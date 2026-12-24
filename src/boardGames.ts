import { CsvError, parse } from 'csv-parse/browser/esm/sync'
import { inventoryNameLimit, type Asset } from './model.ts'

export const checkNotes = {
  entry: 'One per BGG entry; quantity not verified',
  repeat: 'Repeated BGG ID: check physical copies',
  status: 'Marked both owned and previously owned',
}

export const needsReview = (a: Asset) => a.bggCheck === 'repeat' || a.bggCheck === 'status'

export function previewGames(text: string, inventory: Asset[]) {
  let table: string[][]
  try {
    table = parse(text, { bom: true, skip_empty_lines: true, trim: true })
  } catch (error) {
    if (!(error instanceof CsvError)) throw error
    throw new Error(`Invalid CSV near line ${error.lines}. Choose the original BoardGameGeek export.`)
  }
  const header = table[0]?.map((s) => s.trim().toLowerCase()) ?? []
  const title = header.includes('objectname') ? 'objectname' : 'name'
  if (![title, 'own', 'objectid'].every((field) => header.filter((s) => s === field).length === 1))
    throw new Error('Choose a BoardGameGeek collection CSV with objectname, objectid and own columns.')

  const existing = new Map(inventory.map((a) => [a.id, a]))
  const byTitle = new Map(inventory.filter((a) => a.bggId).map((a) => [a.bggId, a]))
  const games = new Map<string, Asset>()
  const conflicts: string[] = []
  let excluded = 0,
    skipped = 0,
    assumed = 0
  for (const [index, row] of table.entries()) {
    if (!index) continue
    const field = (key: string) => row[header.indexOf(key)]?.trim() ?? ''
    const own = field('own').toLowerCase()
    const number = index + 1
    if (['', '0', 'false', 'no'].includes(own) || /^(videogame|rpg)/i.test(field('objecttype'))) {
      excluded++
      continue
    }
    if (!['1', 'true', 'yes'].includes(own)) throw new Error(`Row ${number}: check the ownership flag.`)
    const name = field(title),
      bggId = field('objectid'),
      entry = field('collid')
    if (
      !name ||
      name.length > inventoryNameLimit ||
      !/^[1-9]\d*$/.test(bggId) ||
      (entry && !/^[1-9]\d*$/.test(entry))
    )
      throw new Error(`Row ${number}: check the title and BoardGameGeek IDs.`)
    const quantity = field('quantity')
    const qty = quantity ? Number(quantity) : 1
    if (!Number.isSafeInteger(qty) || qty < 1)
      throw new Error(`Row ${number}: enter a positive whole quantity for the owned game.`)

    // A BGG title can have separate owned copies with different collection IDs.
    const fallback = `bgg-title-${bggId}`
    const id = entry ? `bgg-${entry}` : fallback
    const match = byTitle.get(bggId)
    const previous =
      existing.get(id) ??
      existing.get(fallback) ??
      (!entry && match && existing.has(match.id) ? match : undefined)
    if (previous) {
      if ((quantity && previous.qty !== qty) || previous.bggId !== bggId || previous.id !== id)
        conflicts.push(name)
      skipped++
      continue
    }
    const duplicate = games.get(id)
    if (duplicate) {
      if (!entry || duplicate.bggId !== bggId || duplicate.qty !== qty)
        throw new Error(`Row ${number}: ambiguous copies. Check collid and quantity before importing.`)
      skipped++
      continue
    }
    if (!quantity) assumed++
    const edition = field('version_yearpublished')
    const year = field('yearpublished')
    const model = /^\d{4}$/.test(edition)
      ? `Edition ${edition}`
      : /^\d{4}$/.test(year)
        ? `Published ${year}`
        : ''
    const kind = (field('itemtype') || field('objecttype')).toLowerCase()
    const game: Asset = {
      id,
      name,
      bggId,
      model,
      qty,
      serial: '',
      purchased: '',
      evidence: [],
      bggType: kind.includes('expansion') ? 'Expansion' : kind === 'boardgame' ? 'Game' : undefined,
      bggCheck: !quantity ? 'entry' : undefined,
    }
    const other = byTitle.get(bggId)
    if (other) {
      if (!entry || other.id === fallback)
        throw new Error(`Row ${number}: ambiguous copies. Check collid and quantity before importing.`)
      game.bggCheck = 'repeat'
      if (games.has(other.id) && other.bggCheck !== 'status') other.bggCheck = 'repeat'
    }
    if (['1', 'true', 'yes'].includes(field('prevowned').toLowerCase())) game.bggCheck = 'status'
    byTitle.set(bggId, game)
    games.set(id, game)
  }
  if (!games.size && !skipped) throw new Error('This CSV has no board games marked as owned.')
  return { additions: [...games.values()], excluded, skipped, assumed, conflicts }
}
