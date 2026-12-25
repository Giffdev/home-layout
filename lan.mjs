import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { BlockList, isIPv4 } from 'node:net'
import { networkInterfaces } from 'node:os'

const fields = (value, keys) => Object.fromEntries(keys.map((key) => [key, value[key]]))
const position = ['x', 'y', 'z', 'w', 'd', 'h']
const shelves = ['shelf', 'recordRack', 'chinaCabinet', 'gameShelf', 'bookRow']
const numbers = (rows) => rows?.map((row) => row.map(Number))
const field = (f) => f && { ...fields(f, ['x', 'z', 'step', 'cols']), heights: f.heights.map(Number) }
const guitars = ['acoustic', 'cutaway', 'twelve', 'electric', 'semiHollow']

// Send only the active layout's geometry, display labels and framed textures. Private fields must never
// become shareable merely because the editor starts saving them.
export function viewerProject(doc) {
  const layout = doc.layouts.find((l) => l.id === doc.selectedLayout) ?? doc.layouts[0]
  const items = layout.items.filter((i) => i.kind !== 'sedan' || layout.showCars !== false)
  const shapes = new Map(items.map((item, n) => [item.id, `shape-${n}`]))
  return {
    name: 'Home walkthrough',
    version: doc.version,
    // The lot is listed with the other areas. The county's figures for the house stay behind.
    publicRecord: doc.publicRecord?.lot ? { lot: Number(doc.publicRecord.lot) } : undefined,
    rooms: doc.rooms.map((r) => ({
      ...fields(r, [
        ...position,
        'id',
        'level',
        'floor',
        'paint',
        'ceiling',
        'ceilingRise',
        'round',
        'streetDrop',
      ]),
      name: r.viewerName || r.name,
      view: r.view?.slice(0, 3),
      notch: r.notch && fields(r.notch, ['corner', 'w', 'd']),
      ridge: r.ridge && fields(r.ridge, ['at', 'drop']),
      posts: r.posts?.map((p) => fields(p, ['x', 'z', 'w', 'd', 'h'])),
      soffits: r.soffits?.map((s) => fields(s, ['x', 'z', 'w', 'd', 'h', 'front', 'boxed', 'raised'])),
      lawnSlope: r.lawnSlope && fields(r.lawnSlope, ['rise', 'run']),
      bank: r.bank && fields(r.bank, ['w', 'd', 'drop']),
      chamfers: r.chamfers?.map((c) => fields(c, ['corner', 'w', 'd', 'rail'])),
      ground: r.ground && {
        base: field(r.ground.base),
        beds: r.ground.beds?.map(numbers),
        levels: r.ground.levels?.map((l) => ({
          edge: numbers(l.edge),
          field: field(l.field),
          floor: l.floor,
          plants: l.plants,
        })),
        walls: r.ground.walls?.map((w) => ({
          ...fields(w, ['depth', 'foot', 'steps', 'block']),
          line: numbers(w.line),
        })),
      },
      walls: (r.walls ?? []).map((w) => ({
        ...fields(w, [
          'side',
          'inset',
          'from',
          'to',
          'h',
          'style',
          'street',
          'siding',
          'open',
          'backRoom',
          'thick',
        ]),
        fence: w.fence && { ...fields(w.fence, ['level', 'kick', 'wood']), posts: numbers(w.fence.posts) },
        openings: (w.openings ?? []).map((o) => ({
          ...fields(o, [
            'id',
            'kind',
            'off',
            'w',
            'h',
            'sill',
            'recess',
            'flap',
            'acoustic',
            'slideRight',
            'glazed',
            'curtain',
            'frosted',
            'shade',
            'roller',
            'hingeEnd',
            'outward',
            'swing',
            'single',
            'raw',
          ]),
          bay: o.kind === 'storage' && o.bay ? fields(o.bay, ['stair', 'left', 'right']) : undefined,
          name: o.kind,
        })),
      })),
    })),
    stairs: doc.stairs.map((s) => ({
      ...fields(s, [
        'id',
        'low',
        'high',
        'x',
        'z',
        'w',
        'up',
        'run',
        'count',
        'landing',
        'drop',
        'turn',
        'door',
        'inset',
        'guard',
        'guardFrom',
        'rail',
        'finish',
        'matchPath',
        'enclosed',
        'splitWith',
        'flush',
      ]),
      footWall: s.footWall && fields(s.footWall, ['reach', 'w', 'h']),
      porch: s.porch && fields(s.porch, ['left', 'right', 'from', 'step']),
      artwork: s.artwork,
      name: 'Stairs',
    })),
    layouts: [
      {
        id: 'view',
        name: 'Saved layout',
        items: items.map((i) => ({
          ...fields(i, [...position, 'room', 'kind', 'r', 'finish', 'arm', 'aim', 'canopy', 'screens']),
          species: ['tree', 'flowers'].includes(i.kind) ? i.species : undefined,
          rise: i.kind === 'stringLights' ? i.rise : undefined,
          artwork: ['wallArt', ...shelves, ...guitars].includes(i.kind) ? i.artwork : undefined,
          spines: shelves.includes(i.kind) ? i.spines?.map((s) => s.map(Number)) : undefined,
          paperMm: i.kind === 'wallArt' ? i.paperMm : undefined,
          relief: i.kind === 'wallArt' ? i.relief : undefined,
          throwBlanket: i.kind === 'chair' ? i.throwBlanket : undefined,
          sidePillow: i.kind === 'sofa' ? i.sidePillow : undefined,
          clothGrille: i.kind === 'speakerBox' ? i.clothGrille : undefined,
          covered: i.kind === 'spa' ? i.covered : undefined,
          fronts: i.fronts?.map(String),
          path: i.kind === 'terrace' ? i.path?.map(([x, z]) => [x, z]) : undefined,
          id: shapes.get(i.id),
          name: i.kind,
          inside: shapes.get(i.inside),
          under: shapes.get(i.under),
        })),
      },
    ],
  }
}

export function homeNetwork(address) {
  const nic = Object.values(networkInterfaces())
    .flat()
    .find((entry) => entry && !entry.internal && entry.family === 'IPv4' && entry.address === address)
  if (!nic || !isIPv4(address) || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address))
    throw new Error('Choose the private IPv4 address of this computer’s home network adapter.')
  const prefix = Number(nic.cidr?.split('/')[1])
  if (!Number.isInteger(prefix) || prefix < 8 || prefix > 32)
    throw new Error('Cannot determine the home subnet.')
  const subnet = new BlockList()
  subnet.addSubnet(address, prefix)
  return (ip) => isIPv4(ip) && subnet.check(ip)
}

const viewerPage = (html) =>
  html
    .replace(/<html\b[^>]*>/i, '$&<meta name="home-layout-viewer">')
    .replace(/<title>[^<]*<\/title>/i, '<title>Home Layout · Walkthrough</title>')

// A visitor gets one self-contained page, never an API that can open the project.
export function walkthroughCopy(html, project) {
  if (!/<body\b[^>]*>/i.test(html)) throw new Error('Missing the walkthrough page body.')
  const scene = JSON.stringify(viewerProject(project)).replaceAll('<', '\\u003c')
  // Connections inherit default-src 'none'; this file needs no server, including for its tab icon.
  return viewerPage(html)
    .replace(
      '<meta name="home-layout-viewer">',
      `$&<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'">`,
    )
    .replace(
      /<body\b[^>]*>/i,
      (tag) => `${tag}<script id="saved-walkthrough" type="application/json">${scene}</script>`,
    )
}

export function createViewer(file, html, localNetwork, publicViewing = () => false) {
  const page = viewerPage(html)
  const server = createServer(async (req, res) => {
    const { address, port } = server.address()
    const peer = req.socket.remoteAddress
    const host = `${address}:${port}`
    const reply = (status, body = '', type = 'text/plain') => {
      res.writeHead(status, {
        'Content-Type': `${type}; charset=utf-8`,
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Content-Security-Policy':
          "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
      })
      res.end(body)
    }
    const path = req.url.split('?')[0]
    if (req.headers.host !== host || !localNetwork(peer)) {
      if (!publicViewing()) return reply(403)
      if (req.method === 'GET' && path === '/favicon.ico') return reply(204)
      if (req.method !== 'GET' || path !== '/') return reply(404)
      try {
        const project = JSON.parse(await readFile(file, 'utf8'))
        if (!publicViewing()) return reply(403)
        return reply(200, walkthroughCopy(html, project), 'text/html')
      } catch {
        return reply(500, 'Cannot load the saved walkthrough.')
      }
    }
    if (req.method === 'GET' && path === '/') return reply(200, page, 'text/html')
    if (req.method === 'GET' && path === '/favicon.ico') return reply(204)
    if (path !== '/view') return reply(404)
    if (req.method !== 'POST') return reply(405)
    if (req.headers.origin !== `http://${host}`)
      return reply(403, 'Open the viewer at its home network address.')
    try {
      const data = viewerProject(JSON.parse(await readFile(file, 'utf8')))
      return reply(200, JSON.stringify(data), 'application/json')
    } catch (error) {
      console.error('Cannot load the saved walkthrough:', error.code ?? error.name)
      return reply(500, 'Cannot read the saved model. Check the project on the host computer.')
    }
  })
  return server
}
