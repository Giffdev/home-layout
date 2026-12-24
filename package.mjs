import { createReadStream, createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { readFile } from 'node:fs/promises'
import inline from 'html-inline'

await pipeline(
  createReadStream('packed/index.html'),
  inline({ basedir: 'packed' }),
  createWriteStream('bundle.html'),
)
const html = await readFile('bundle.html', 'utf8')
if (/<script[^>]*\bsrc=|<link[^>]*stylesheet/i.test(html) || !html.includes('home-layout-local')) {
  throw new Error('Missing bundled script or stylesheet. Do not distribute this file.')
}
console.log('Offline app ready: bundle.html')
