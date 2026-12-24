import { readProject, type Project } from './model.ts'

declare global {
  interface Window {
    showSaveFilePicker?: (options: PickerOptions & { suggestedName: string }) => Promise<FileSystemFileHandle>
    showOpenFilePicker?: (options: PickerOptions) => Promise<FileSystemFileHandle[]>
  }
}
type PickerOptions = { types: { description: string; accept: Record<string, string[]> }[] }
const options = {
  types: [{ description: 'Home Layout project', accept: { 'application/json': ['.json'] } }],
}
export type Target =
  | { type: 'desktop'; version: string }
  | { type: 'picker'; handle: FileSystemFileHandle; time: number }
  | { type: 'download' }
export type Loaded = { doc: Project; target?: Target }
const localHeaders = { 'X-Home-Layout': 'local' }
export const viewing = !!document.querySelector('meta[name=home-layout-viewer]')
export const sharing = !!document.querySelector('meta[name=home-layout-sharing]')

export async function sharingInfo(publicViewing?: boolean) {
  const response = await fetch(publicViewing === undefined ? '/sharing' : '/sharing/public', {
    method: publicViewing === undefined ? 'GET' : publicViewing ? 'PUT' : 'DELETE',
    headers: localHeaders,
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(await response.text())
  const data: unknown = await response.json()
  if (
    !data ||
    typeof data !== 'object' ||
    !('url' in data) ||
    typeof data.url !== 'string' ||
    !('publicViewing' in data) ||
    typeof data.publicViewing !== 'boolean'
  )
    throw new Error('Cannot read the connection details.')
  return { url: data.url, publicViewing: data.publicViewing }
}

export async function downloadWalkthrough() {
  const response = await fetch('/walkthrough.html', { headers: localHeaders, cache: 'no-store' })
  if (!response.ok) throw new Error(await response.text())
  download(await response.blob(), 'Home walkthrough.html')
}

export async function stopSharing() {
  const response = await fetch('/sharing', { method: 'DELETE', headers: localHeaders })
  if (!response.ok) throw new Error(await response.text())
}
export function message(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}
export const cancelled = (error: unknown) => error instanceof DOMException && error.name === 'AbortError'

export function download(file: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function desktop(response: Response): Target {
  const version = response.headers.get('ETag')
  if (!version) throw new Error('The local file revision is missing. Reopen the project.')
  return { type: 'desktop', version }
}
export async function loadLocal(): Promise<Loaded | null> {
  if (viewing) {
    const snapshot = document.getElementById('saved-walkthrough')
    if (snapshot) return { doc: readProject(JSON.parse(snapshot.textContent)) }
    const response = await fetch('/view', { method: 'POST', cache: 'no-store' })
    if (!response.ok)
      throw new Error((await response.text()) || 'Open the home network address shown on your PC.')
    return { doc: readProject(await response.json()) }
  }
  // The demo page carries a project of its own. Saving it asks for a file on the visitor's computer.
  const sample = document.getElementById('sample-home')
  if (sample) return { doc: readProject(JSON.parse(sample.textContent)) }
  if (!document.querySelector('meta[name=home-layout-local]')) return null
  const response = await fetch('/project', { headers: localHeaders, cache: 'no-store' })
  if (!response.ok) throw new Error(await response.text())
  return { doc: readProject(await response.json()), target: desktop(response) }
}
export async function openProject(file?: File): Promise<Loaded> {
  if (file) return { doc: readProject(JSON.parse(await file.text())), target: { type: 'download' } }
  if (!window.showOpenFilePicker) throw new Error('Choose a local JSON file to open.')
  const [handle] = await window.showOpenFilePicker(options)
  const chosen = await handle.getFile()
  return {
    doc: readProject(JSON.parse(await chosen.text())),
    target: { type: 'picker', handle, time: chosen.lastModified },
  }
}
export async function saveProject(doc: Project, target?: Target): Promise<Target> {
  const body = JSON.stringify(readProject(doc), null, 2)
  if (target?.type === 'desktop') {
    const response = await fetch('/project', {
      method: 'PUT',
      headers: { ...localHeaders, 'Content-Type': 'application/json', 'If-Match': target.version },
      body,
    })
    if (!response.ok) throw new Error(await response.text())
    return desktop(response)
  }
  if (!window.showSaveFilePicker && target?.type !== 'picker') {
    download(new Blob([body], { type: 'application/json' }), 'Home.studio.json')
    return { type: 'download' }
  }
  const handle =
    target?.type === 'picker'
      ? target.handle
      : await window.showSaveFilePicker!({ ...options, suggestedName: 'Home copy.studio.json' })
  const before = await handle.getFile()
  if (target?.type === 'picker' && target.time !== before.lastModified)
    throw new Error('File changed elsewhere. Use Save as to preserve both versions.')
  const writer = await handle.createWritable()
  await writer.write(body)
  await writer.close()
  return { type: 'picker', handle, time: (await handle.getFile()).lastModified }
}
