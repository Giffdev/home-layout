// Writes demo/index.html: the app with the sample home inside it, as one page that needs no server.
// Run `npm run build` first.
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const at = (path) => new URL(path, import.meta.url)
const html = await readFile(at('../bundle.html'), 'utf8')
const project = JSON.parse(await readFile(at('Sample home.studio.json'), 'utf8'))
const policy =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'"
const page = html
  .replace(/<html\b[^>]*>/i, `$&<meta http-equiv="Content-Security-Policy" content="${policy}">`)
  .replace(/<title>[^<]*<\/title>/i, '<title>Home Layout · Sample home</title>')
  .replace(
    /<body\b[^>]*>/i,
    (tag) =>
      `${tag}<script id="sample-home" type="application/json">${JSON.stringify(project).replaceAll('<', '\\u003c')}</script>`,
  )
if (!page.includes('id="sample-home"')) throw new Error('Could not add the sample home to the page.')
await mkdir(at('../demo/'), { recursive: true })
await writeFile(at('../demo/index.html'), page)
console.log('Wrote demo/index.html')
