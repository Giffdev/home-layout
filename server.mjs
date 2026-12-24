import { createServer } from 'node:http'
import { readFile, rename, writeFile, copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { createViewer, homeNetwork, walkthroughCopy } from './lan.mjs'

const args = process.argv.slice(2)
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const file = value('--file') ? resolve(value('--file')) : null
const html = await readFile(new URL('bundle.html', import.meta.url), 'utf8')
const address = value('--lan')
if (args.includes('--lan') && (!address || !file))
  throw new Error('Specify --file and --lan with a home IPv4 address.')
let publicViewing = false
const viewer = address ? createViewer(file, html, homeNetwork(address), () => publicViewing) : null
const editor = file ? html.replace(/<html\b[^>]*>/i, '$&<meta name="home-layout-local">') : html
const sharedEditor = viewer ? editor.replace(/<html\b[^>]*>/i, '$&<meta name="home-layout-sharing">') : editor
const revision = (bytes) => `"${createHash('sha256').update(bytes).digest('hex')}"`
let writing = false

export const server = createServer(async (req, res) => {
  const local = `127.0.0.1:${server.address().port}`
  const end = (code, data = '', type = 'text/plain; charset=utf-8') => {
    res.writeHead(code, {
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy':
        "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; font-src data:; frame-ancestors 'none'; base-uri 'none'",
    })
    res.end(data)
  }
  if (req.headers.host !== local) return end(403, 'Open this app on the local computer.')
  const path = req.url.split('?')[0]
  if (path === '/' && req.method === 'GET')
    return end(200, viewer?.listening ? sharedEditor : editor, 'text/html; charset=utf-8')
  if (path === '/favicon.ico') return end(204)
  if (!file || !['/project', '/sharing', '/sharing/public', '/walkthrough.html'].includes(path))
    return end(404, 'Not found.')
  if (req.headers['x-home-layout'] !== 'local' || req.headers['sec-fetch-site'] !== 'same-origin')
    return end(403, 'Open this file in Home Layout.')
  if (path === '/sharing' || path === '/sharing/public') {
    const bound = viewer?.address()
    if (!bound) return end(404, 'Network sharing is off. Start the sharing launcher again to reconnect.')
    if (path === '/sharing/public') {
      if (req.headers.origin !== `http://${local}`) return end(403)
      if (!['PUT', 'DELETE'].includes(req.method)) return end(405)
      publicViewing = req.method === 'PUT'
    } else if (req.method === 'DELETE' && req.headers.origin === `http://${local}`) {
      publicViewing = false
      viewer.close()
      viewer.closeAllConnections()
      return end(204)
    } else if (req.method !== 'GET') return end(405)
    return end(
      200,
      JSON.stringify({ url: `http://${bound.address}:${bound.port}/`, publicViewing }),
      'application/json',
    )
  }
  try {
    if (path === '/walkthrough.html') {
      if (req.method !== 'GET') return end(405)
      const copy = walkthroughCopy(html, JSON.parse(await readFile(file, 'utf8')))
      res.setHeader('Content-Disposition', 'attachment; filename="Home walkthrough.html"')
      return end(200, copy, 'text/html; charset=utf-8')
    }
    if (req.method === 'GET') {
      const data = await readFile(file)
      res.setHeader('ETag', revision(data))
      return end(200, data, 'application/json')
    }
    if (req.method !== 'PUT' || req.headers.origin !== `http://${local}`) return end(405)
    if (writing) return end(409, 'Another save is running. Try again after it finishes.')
    writing = true
    try {
      const parts = []
      for await (const part of req) parts.push(part)
      const data = Buffer.concat(parts)
      const project = JSON.parse(data.toString('utf8'))
      if (project?.version !== 1 || !project.rooms?.length || !project.layouts?.length)
        return end(400, 'Invalid project; not saved.')
      if (revision(await readFile(file)) !== req.headers['if-match'])
        return end(409, 'File changed elsewhere. Use Save as to keep both versions.')
      const next = file + '.' + randomUUID() + '.tmp'
      await copyFile(file, file + '.previous')
      await writeFile(next, data, { flag: 'wx' })
      await rename(next, file)
      res.setHeader('ETag', revision(data))
      return end(204)
    } finally {
      writing = false
    }
  } catch (error) {
    console.error('Local document operation failed:', error.code ?? error.name)
    return end(
      500,
      req.method === 'GET'
        ? 'Cannot open the local project. Check that the Space folder is present.'
        : 'Could not write to this folder. Your changes are still open; try Save as.',
    )
  }
})
server.on('close', () => {
  if (viewer?.listening) viewer.close()
})
server.listen(Number(value('--port') ?? 0), '127.0.0.1', () => {
  if (viewer) {
    const port = Number(value('--lan-port') ?? 5188)
    viewer.on('error', (err) => {
      console.error(`Sharing unavailable on ${address}:${port}: ${err.message}`)
      server.close()
      process.exitCode = 1
    })
    viewer.listen(port, address, () =>
      console.log(
        `Read-only home viewer: http://${address}:${viewer.address().port}/ — available to this subnet.`,
      ),
    )
  }
  const url = `http://127.0.0.1:${server.address().port}/`
  console.log(`Home Layout: ${url}\nKeep this window open while editing. Press Ctrl+C to stop.`)
  if (args.includes('--open') && process.platform === 'win32')
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { stdio: 'ignore' })
})
