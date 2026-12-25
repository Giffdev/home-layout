import { Download, FileSpreadsheet, FileUp, PackageOpen, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import writeXlsxFile, { type SheetData } from 'write-excel-file'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { checkNotes, needsReview, previewGames } from './boardGames.ts'
import { Button, IconButton, Modal } from './ui.tsx'
import {
  categories,
  categoryOf,
  inventoryNameLimit,
  priceCents,
  productSize,
  uid,
  type Asset,
  type Project,
} from './model.ts'
import { download, message } from './files.ts'

async function evidence(file: File): Promise<Asset['evidence'][number]> {
  if (!['image/png', 'image/jpeg', 'application/pdf'].includes(file.type))
    throw new Error('Choose a PNG, JPEG or PDF file.')
  const ext = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : 'jpg'
  let blob: Blob = file
  if (ext !== 'pdf') {
    const im = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    canvas.width = im.width
    canvas.height = im.height
    canvas.getContext('2d')!.drawImage(im, 0, 0)
    im.close()
    blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Could not prepare this image.'))),
        file.type,
        0.94,
      ),
    )
  }
  const content = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the selected file.'))
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.readAsDataURL(blob)
  })
  return { ext, content }
}
const evidencePath = (a: Asset, n: number) => `Evidence/${a.id}/${n + 1}.${a.evidence[n].ext}`
const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const location = (doc: Project, a: Asset) => doc.rooms.find((r) => r.id === a.room)?.name ?? 'Unassigned'
const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
type Retail = NonNullable<Asset['retail']>
const priceTypes = {
  new: 'Store price, new',
  similar: 'Store price, current version',
  list: 'Last list price',
} satisfies Record<Retail['basis'], string>
const usd = (cents: number) => `$${money.format(cents / 100)}`
const checked = (r: Retail) => day.format(new Date(r.checked))

// Column 1 is A, 27 is AA.
const letters = (n: number): string =>
  n > 26 ? letters(Math.floor((n - 1) / 26)) + letters(((n - 1) % 26) + 1) : String.fromCharCode(64 + n)

type Column = { title: string; width: number; wrap?: boolean; align?: 'right' | 'center'; format?: string }
// How many lines a text takes in a column of this width. Excel sets it in 11 point Arial, breaks it between words, and
// gives a column 8 pixels to a unit, less a little space at its sides.
function lines(pen: CanvasRenderingContext2D, text: string, width: number) {
  const room = width * 8 - 9,
    size = (part: string) => pen.measureText(part).width
  return text.split('\n').reduce((total, part) => {
    let line = '',
      count = 1
    for (const word of part.split(' ')) {
      const longer = line ? `${line} ${word}` : word
      if (size(longer) <= room) {
        line = longer
        continue
      }
      if (line) count++
      count += Math.ceil(size(word) / room) - 1
      line = word
    }
    return total + count
  }, 0)
}

async function exportList(doc: Project, bundle: boolean) {
  // The files themselves only come with the backup, so only there does a list of them help.
  const withEvidence = bundle && doc.inventory.some((a) => a.evidence.length)
  const withMusic = doc.inventory.some((a) => a.discogs)
  const withSpecs = doc.inventory.some((a) => a.product)
  const withPurchases = doc.inventory.some(
    (a) => a.paidCents !== undefined || a.retail || a.purchasedFrom || a.orderNumber,
  )
  const withRetail = doc.inventory.some((a) => a.retail && a.paidCents === undefined)
  const withCategories = doc.inventory.some(categoryOf)
  const withNotes = doc.inventory.some((a) => a.purchaseNote)
  const inches = { width: 13.375, align: 'right', format: '#,##0.0##' } as const
  const columns: Column[] = [
    { title: 'Record ID', width: 20 },
    ...(withCategories ? [{ title: 'Category', width: 22.5 }] : []),
    { title: 'Item', width: 50, wrap: true },
    { title: 'Model', width: 25, wrap: true },
    { title: 'Quantity', width: 10.875, align: 'right', format: '0' },
    { title: 'Serial number(s)', width: 17.5 },
    { title: 'Purchase date', width: 15, align: 'right' },
    ...(withEvidence ? [{ title: 'Evidence files', width: 52, wrap: true }] : []),
    ...(withPurchases
      ? [
          {
            title: 'Total price (all units)',
            width: 17.5,
            align: 'right',
            format: '#,##0.00;(#,##0.00);"-"',
          } as const,
          { title: 'Currency', width: 11.625, align: 'center' } as const,
          { title: 'Price type', width: 29.125 },
          { title: 'Purchased from', width: 31.625 },
          { title: 'Order number', width: 23.375 },
        ]
      : []),
    ...(withNotes ? [{ title: 'Purchase note', width: 50, wrap: true }] : []),
    ...(withRetail ? [{ title: 'Store price source', width: 46.625 }] : []),
    { title: 'Room', width: 20.875 },
    ...(withSpecs
      ? [
          { title: 'Product width', ...inches },
          { title: 'Product depth', ...inches },
          { title: 'Product height', ...inches },
          { title: 'Unit', width: 9.125, align: 'center' } as const,
          { title: 'Finish', width: 30, wrap: true },
          { title: 'Size basis', width: 50, wrap: true },
          { title: 'Product source', width: 36.625 },
        ]
      : []),
    ...(withMusic
      ? [
          { title: 'Artist', width: 30, wrap: true },
          { title: 'Release year / region', width: 27.5 },
          { title: 'Format', width: 40, wrap: true },
          { title: 'Label / catalog number', width: 40, wrap: true },
          { title: 'Discogs release ID', width: 17.5 },
          { title: 'Release URL', width: 36.625 },
        ]
      : []),
  ]
  const data: SheetData = [
    columns.map(({ title, align }) => ({
      value: title,
      fontWeight: 'bold',
      type: String,
      backgroundColor: '#58233A',
      color: '#FFFFFF',
      height: 36,
      align: align ?? 'left',
      alignVertical: 'center',
      wrap: true,
    })),
  ]
  const pen = document.createElement('canvas').getContext('2d')!
  pen.font = '14.667px Arial'
  const files: Record<string, Uint8Array> = {}
  for (const [index, a] of doc.inventory.entries()) {
    const paths = a.evidence.map((file, j) => {
      const path = evidencePath(a, j)
      if (bundle) files[path] = decode(file.content)
      return path
    })
    // A purchase always counts first. The store price only stands in where none is known.
    const store = a.paidCents === undefined ? a.retail : undefined
    const total = store ? store.cents * a.qty : a.paidCents
    const source = store
      ? `${a.qty > 1 ? `${a.qty} × ${usd(store.cents)} at ` : ''}${store.seller}, ${checked(store)}${store.note ? ` (${store.note})` : ''} ? ${store.source}`
      : ''
    const fields = [
      a.id,
      ...(withCategories ? [categoryOf(a) ?? ''] : []),
      a.name,
      a.model,
      a.qty,
      a.serial,
      a.purchased,
    ]
    if (withEvidence) fields.push(paths.join('\n'))
    if (withPurchases)
      fields.push(
        total === undefined ? '' : total / 100,
        store ? 'USD' : (a.currency ?? ''),
        store ? priceTypes[store.basis] : a.paidCents === undefined ? '' : 'Paid',
        a.purchasedFrom ?? '',
        a.orderNumber ?? '',
      )
    if (withNotes) fields.push(a.purchaseNote ?? '')
    if (withRetail) fields.push(source)
    fields.push(location(doc, a))
    if (withSpecs) {
      const ref = a.product
      fields.push(
        ref?.w ?? '',
        ref?.d ?? '',
        ref?.h ?? '',
        ref?.unit ?? '',
        ref?.finish ?? '',
        ref?.basis ?? '',
        ref?.source ?? '',
      )
    }
    if (withMusic) {
      const release = a.discogs
      fields.push(
        release?.artist ?? '',
        release?.edition ?? '',
        release?.format ?? '',
        release?.label ?? '',
        release?.releaseId ?? '',
        release ? `https://www.discogs.com/release/${release.releaseId}` : '',
      )
    }
    const rows = fields.map((value, n) => (columns[n].wrap ? lines(pen, String(value), columns[n].width) : 1))
    data.push(
      fields.map((value, n) => {
        const { align, format, wrap } = columns[n]
        const number = typeof value === 'number'
        return {
          type: number ? Number : String,
          value,
          format: number ? format : undefined,
          backgroundColor: index % 2 ? '#F7F4EF' : '#FFFFFF',
          align: align ?? 'left',
          alignVertical: 'top',
          wrap,
          height: 14.25 * Math.max(...rows),
        }
      }),
    )
  }
  const workbook = await writeXlsxFile(data, {
    sheet: 'Home inventory',
    columns: columns.map(({ width }) => ({ width })),
    fontFamily: 'Arial',
    fontSize: 11,
    stickyRowsCount: 1,
    orientation: 'landscape',
  })
  // Filter buttons on the header row, which the library has no setting for.
  const book = unzipSync(new Uint8Array(await workbook.arrayBuffer()))
  const sheet = 'xl/worksheets/sheet1.xml'
  const corner = `${letters(columns.length)}${data.length}`
  book[sheet] = strToU8(
    strFromU8(book[sheet]).replace('</sheetData>', `</sheetData><autoFilter ref="A1:${corner}"/>`),
  )
  const file = new Uint8Array(zipSync(book))
  if (!bundle) {
    download(
      new Blob([file], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      'Inventory.xlsx',
    )
    return
  }
  files['Inventory.xlsx'] = file
  download(
    new Blob([new Uint8Array(zipSync(files, { level: 1 }))], { type: 'application/zip' }),
    'Inventory with evidence.zip',
  )
}

function GameImport({ doc, add, close }: { doc: Project; add: (games: Asset[]) => void; close: () => void }) {
  const [batch, setBatch] = useState<ReturnType<typeof previewGames>>()
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (!file) return
    setReading(true)
    setError('')
    setBatch(undefined)
    try {
      setBatch(previewGames(await file.text(), doc.inventory))
    } catch (err) {
      setError(message(err))
    } finally {
      setReading(false)
    }
  }
  return (
    <Modal
      title="Import board games"
      description="Only owned games and expansions are added. The CSV stays on this computer. Prices, comments, ratings and play history are ignored."
      close={close}
    >
      <p>
        {doc.gameCollection ? (
          <a className="collection-link" href={doc.gameCollection} target="_blank" rel="noreferrer">
            Open your BoardGameGeek collection
          </a>
        ) : (
          'Open your BoardGameGeek collection'
        )}{' '}
        and download the <b>Owned</b> CSV. Sign in there if needed.
      </p>
      <label className="file-drop">
        <FileUp size={18} /> {reading ? 'Reading…' : 'Choose collection CSV'}
        <input type="file" accept=".csv,text/csv" onChange={choose} disabled={reading} />
      </label>
      {error && <p role="alert">{error}</p>}
      {batch && (
        <>
          <div className="reading game-counts">
            <div>
              New records<strong>{batch.additions.length}</strong>
            </div>
            <div>
              New copies<strong>{batch.additions.reduce((n, a) => n + a.qty, 0)}</strong>
            </div>
            <div>
              Skipped<strong>{batch.skipped + batch.excluded}</strong>
            </div>
          </div>
          <p className="hint">
            {batch.skipped} already listed or repeated · {batch.excluded} not owned or not board games.
            {batch.assumed > 0 && ` ${batch.assumed} blank quantities counted as one each.`} Existing records,
            locations and evidence won't change.
          </p>
          {batch.conflicts.length > 0 && (
            <p className="warnings" role="alert">
              Different quantities or IDs left unchanged. Check: {batch.conflicts.join(', ')}.
            </p>
          )}
          {batch.additions.length > 0 && (
            <div className="game-preview">
              {batch.additions.map((a) => (
                <div key={a.id}>
                  <span>{a.name}</span>
                  <b>×{a.qty}</b>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <div className="dialog-actions">
        <Button onClick={close}>Cancel</Button>
        <Button
          variant="primary"
          disabled={!batch?.additions.length}
          onClick={() => batch && add(batch.additions)}
        >
          Add owned games
        </Button>
      </div>
    </Modal>
  )
}

type Props = { doc: Project; update: (fn: (p: Project) => void) => void; report: (text: string) => void }
export function Inventory({ doc, update, report }: Props) {
  const [filter, setFilter] = useState(''),
    [category, setCategory] = useState('all'),
    [importing, setImporting] = useState(false),
    [edit, setEdit] = useState<Asset>(),
    [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const games = doc.inventory.filter((a) => a.bggId)
  const music = doc.inventory.filter((a) => a.discogs)
  const sized = doc.inventory.filter((a) => a.product)
  const review = games.filter(needsReview)
  const groups = [
    { id: 'all', label: 'All', items: doc.inventory },
    ...categories
      .map((name) => ({
        id: name as string,
        label: name as string,
        items: doc.inventory.filter((a) => categoryOf(a) === name),
      }))
      .filter((g) => g.items.length),
    ...(sized.length ? [{ id: 'specs', label: 'Product specs', items: sized }] : []),
    ...(review.length ? [{ id: 'review', label: 'Review', items: review }] : []),
  ]
  const group = groups.find((g) => g.id === category) ?? groups[0]
  const rows = group.items.filter((a) =>
    [
      a.id,
      a.name,
      a.model,
      a.product?.finish,
      a.product?.basis,
      a.product && productSize(a.product),
      a.serial,
      a.purchasedFrom,
      a.orderNumber,
      a.purchaseNote,
      a.paidCents === undefined ? a.retail?.seller : undefined,
      categoryOf(a),
      location(doc, a),
      a.shelf,
      a.bggType,
      a.bggId && `board game BGG ${a.bggId}`,
      a.discogs &&
        `Discogs ${a.discogs.releaseId} ${a.discogs.artist} ${a.discogs.format} ${a.discogs.edition} ${a.discogs.label}`,
    ]
      .join(' ')
      .toLowerCase()
      .includes(filter.toLowerCase()),
  )
  function begin(a: Asset) {
    setProblem('')
    setEdit(a)
  }
  async function attach(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.currentTarget.files ?? [])
    e.currentTarget.value = ''
    if (!edit || !files.length) return
    setBusy(true)
    try {
      const additions = await Promise.all(files.map(evidence))
      setEdit({ ...edit, evidence: [...edit.evidence, ...additions] })
      setProblem('')
    } catch (error) {
      setProblem(message(error))
    } finally {
      setBusy(false)
    }
  }
  async function run(bundle: boolean) {
    setBusy(true)
    try {
      await exportList(doc, bundle)
      report(
        bundle
          ? 'Backup ZIP exported. Save a copy on an encrypted drive off-site.'
          : 'Inventory workbook exported.',
      )
    } catch (e) {
      report(`Export failed: ${message(e)}`)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="inventory">
      <div className="inventory-page">
        <header>
          <div>
            <span className="eyebrow">Private records</span>
            <h1>Home inventory</h1>
            <p>
              {doc.inventory.length} records ·{' '}
              {games.length
                ? `${games.length} BoardGameGeek entries`
                : `${doc.inventory.reduce((n, a) => n + a.qty, 0)} units or sets`}
              {!!music.length && ` · ${music.length} Discogs releases`}
            </p>
          </div>
          <div className="row">
            <Button disabled={busy} onClick={() => setImporting(true)}>
              <FileUp />
              Import games
            </Button>
            <Button disabled={busy || !doc.inventory.length} onClick={() => run(false)}>
              <FileSpreadsheet />
              Excel
            </Button>
            <Button disabled={busy || !doc.inventory.length} onClick={() => run(true)}>
              <Download />
              Backup ZIP
            </Button>
            <Button
              variant="primary"
              onClick={() =>
                begin({ id: uid(), name: '', qty: 1, serial: '', purchased: '', model: '', evidence: [] })
              }
            >
              <Plus />
              Add record
            </Button>
          </div>
        </header>
        <div className="inventory-tools">
          {groups.length > 1 && (
            <div className="inventory-filters">
              {groups.map((g) => (
                <button key={g.id} aria-pressed={group.id === g.id} onClick={() => setCategory(g.id)}>
                  {g.label} <b>{g.items.length}</b>
                </button>
              ))}
            </div>
          )}
          <label>
            <Search size={17} />
            <input
              aria-label="Search inventory"
              placeholder="Search items, artists, rooms or orders"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          {!games.length && !music.length && (
            <p>Owned items only. Moving or trying furniture never changes this list.</p>
          )}
        </div>
        {group.id === 'specs' ? (
          <p className="inventory-note">
            Published product sizes, not measured clearances. Check the installed orientation, cables, handles
            and door swings separately. Exports include all records.
          </p>
        ) : group.id === 'Media' ? (
          <p className="inventory-note">
            One entry per Discogs release, not per disc. Sets count once. Condition is not recorded. Exports
            include all records.
          </p>
        ) : (
          games.length > 0 &&
          ['all', 'Board games', 'review'].includes(group.id) && (
            <p className="inventory-note">
              {group.id === 'review'
                ? 'Check repeated entries and conflicting ownership before using these counts.'
                : 'BoardGameGeek entries are not a physical box count. Room and shelf are left blank until you assign them.'}{' '}
              Exports include all records.
            </p>
          )
        )}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {['Item', 'Room', 'Qty', 'Serial number', 'Evidence', ''].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} onClick={() => begin(a)}>
                  <td>
                    <b>{a.name}</b>
                    {a.discogs && (
                      <>
                        <small>
                          {a.discogs.artist} · {a.discogs.edition}
                        </small>
                        <small>{a.discogs.format}</small>
                        <small>
                          {a.discogs.label} · Discogs #{a.discogs.releaseId}
                        </small>
                      </>
                    )}
                    {(a.model || a.bggId) && (
                      <small>
                        {[a.bggType, a.model, a.bggId && `BGG #${a.bggId}`].filter(Boolean).join(' · ')}
                      </small>
                    )}
                    {a.product && (
                      <>
                        <small>
                          {productSize(a.product)}
                          {a.product.finish && ` · ${a.product.finish}`}
                        </small>
                        <small>
                          {a.product.basis} ·{' '}
                          <a
                            className="collection-link"
                            href={a.product.source}
                            onClick={(e) => e.stopPropagation()}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Source
                          </a>
                        </small>
                      </>
                    )}
                    {a.paidCents !== undefined && (
                      <small>
                        Paid {a.currency ? `${a.currency} ` : ''}
                        {money.format(a.paidCents / 100)}
                        {a.qty > 1 && ` in total for ${a.qty}`}
                        {!a.currency && ' · Currency not set'}
                      </small>
                    )}
                    {a.paidCents === undefined && a.retail && (
                      <small>
                        {priceTypes[a.retail.basis]} {usd(a.retail.cents * a.qty)}
                        {a.qty > 1 && ` for ${a.qty}, ${usd(a.retail.cents)} each`} ·{' '}
                        <a
                          className="collection-link"
                          href={a.retail.source}
                          onClick={(e) => e.stopPropagation()}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {a.retail.seller}
                        </a>
                        , {checked(a.retail)}
                      </small>
                    )}
                    {(a.purchasedFrom || a.orderNumber) && (
                      <small>
                        {[a.purchasedFrom, a.orderNumber && `Order ${a.orderNumber}`]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    )}
                    {a.purchaseNote && <small>{a.purchaseNote}</small>}
                    {a.bggCheck && needsReview(a) && (
                      <small className="review">
                        {checkNotes[a.bggCheck]} · {a.id}
                      </small>
                    )}
                  </td>
                  <td>
                    {location(doc, a)}
                    {a.shelf && <small>{a.shelf}</small>}
                  </td>
                  <td title={a.bggCheck && checkNotes[a.bggCheck]}>
                    {a.qty}
                    {a.bggCheck && <small>Unverified</small>}
                  </td>
                  <td>{a.serial || '—'}</td>
                  <td>{a.evidence.length || '—'}</td>
                  <td>
                    <IconButton title={`Edit ${a.name}`}>
                      <Pencil />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <p className="empty-row">
              <PackageOpen />{' '}
              {filter
                ? 'No matching records.'
                : group.id === 'review'
                  ? 'No flagged entries.'
                  : 'Add your first owned item.'}
            </p>
          )}
        </div>
        <p className="hint">
          Backup ZIP contains a workbook and any attached evidence. It is not encrypted. Store an encrypted
          copy away from home and confirm it opens on another computer.
        </p>
      </div>
      {importing && (
        <GameImport
          doc={doc}
          close={() => setImporting(false)}
          add={(games) => {
            update((p) => {
              p.inventory.push(...games)
            })
            setImporting(false)
            setCategory('Board games')
            setFilter('')
            report(`Added ${games.length} records. Save the project to keep them.`)
          }}
        />
      )}
      {edit && (
        <Modal
          title={edit.name || 'New record'}
          description="Private inventory, independent of every design. Save your project after updating records."
          close={() => {
            if (!busy) setEdit(undefined)
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!edit.name.trim() || !Number.isInteger(edit.qty) || edit.qty < 1) {
                setProblem('Enter a name and a positive whole quantity.')
                return
              }
              const fields = new FormData(e.currentTarget)
              const text = (key: string) => String(fields.get(key) ?? '').trim()
              let paidCents
              try {
                paidCents = priceCents(text('paid'))
              } catch (error) {
                setProblem(message(error))
                return
              }
              const currency = text('currency').toUpperCase()
              if (currency && (paidCents === undefined || !/^[A-Z]{3}$/.test(currency))) {
                setProblem('Enter a price and its three-letter currency code, such as USD or AUD.')
                return
              }
              const record: Asset = {
                ...edit,
                bggCheck: fields.has('verified') ? undefined : edit.bggCheck,
                purchased: text('purchased'),
                paidCents,
                currency: currency || undefined,
                purchasedFrom: text('seller') || undefined,
                orderNumber: text('order') || undefined,
                purchaseNote: text('purchaseNote') || undefined,
              }
              update((p) => {
                const index = p.inventory.findIndex((a) => a.id === edit.id)
                if (index < 0) p.inventory.push(record)
                else p.inventory[index] = record
              })
              if (!doc.inventory.some((a) => a.id === edit.id)) {
                setCategory('all')
                setFilter('')
              }
              setEdit(undefined)
            }}
          >
            <div className="form-grid">
              <label className="full">
                Item name
                <input
                  value={edit.name}
                  maxLength={inventoryNameLimit}
                  required
                  onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                />
              </label>
              <label>
                Category
                <select
                  value={categoryOf(edit) ?? ''}
                  onChange={(e) =>
                    setEdit({ ...edit, category: categories.find((name) => name === e.target.value) })
                  }
                >
                  <option value="">Not set</option>
                  {categories.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                Model
                <input value={edit.model} onChange={(e) => setEdit({ ...edit, model: e.target.value })} />
              </label>
              <label>
                Room
                <select
                  value={edit.room ?? ''}
                  onChange={(e) => setEdit({ ...edit, room: e.target.value || undefined, shelf: undefined })}
                >
                  <option value="">Unassigned</option>
                  {doc.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              {(edit.bggId || edit.discogs) && (
                <label className="full">
                  Shelf · {edit.discogs ? `Discogs #${edit.discogs.releaseId}` : `BGG #${edit.bggId}`}
                  <input
                    list="game-shelves"
                    maxLength={160}
                    placeholder={edit.room ? 'Unassigned' : 'Select a room first'}
                    disabled={!edit.room}
                    value={edit.shelf ?? ''}
                    onChange={(e) => setEdit({ ...edit, shelf: e.target.value })}
                  />
                  <datalist id="game-shelves">
                    {doc.layouts[0].items
                      .filter((i) =>
                        edit.discogs
                          ? i.kind === 'recordRack'
                          : i.room === edit.room && ['gameShelf', 'chinaCabinet', 'shelf'].includes(i.kind),
                      )
                      .map((i) => (
                        <option key={i.id} value={i.name} />
                      ))}
                  </datalist>
                </label>
              )}
              <label>
                Quantity
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={edit.qty || ''}
                  onChange={(e) => setEdit({ ...edit, qty: Number(e.target.value) })}
                />
              </label>
              <label>
                Purchase date
                <input
                  name="purchased"
                  type={edit.purchased.includes('/') ? 'text' : 'date'}
                  defaultValue={edit.purchased}
                />
              </label>
              <label>
                Total paid, all units
                <input
                  name="paid"
                  inputMode="decimal"
                  placeholder="Optional"
                  defaultValue={edit.paidCents === undefined ? '' : money.format(edit.paidCents / 100)}
                />
              </label>
              <label>
                Currency
                <input name="currency" maxLength={3} placeholder="USD, AUD…" defaultValue={edit.currency} />
              </label>
              <label className="full">
                Purchased from
                <input name="seller" maxLength={160} defaultValue={edit.purchasedFrom} />
              </label>
              <label>
                Order number
                <input name="order" maxLength={160} defaultValue={edit.orderNumber} />
              </label>
              <label>
                Serial number(s)
                <input value={edit.serial} onChange={(e) => setEdit({ ...edit, serial: e.target.value })} />
              </label>
              <label className="full">
                Purchase note
                <input
                  name="purchaseNote"
                  maxLength={160}
                  placeholder="Optional, e.g. shipping on a shared order"
                  defaultValue={edit.purchaseNote}
                />
              </label>
            </div>
            {edit.retail && (
              <div className="hint">
                {priceTypes[edit.retail.basis]}: {usd(edit.retail.cents)}
                {edit.qty > 1 && ' each'} at{' '}
                <a className="collection-link" href={edit.retail.source} target="_blank" rel="noreferrer">
                  {edit.retail.seller}
                </a>
                , {checked(edit.retail)}. Used until you enter what you paid.
                {edit.retail.note && ` ${edit.retail.note}.`}
                <br />
                <Button variant="ghost" onClick={() => setEdit({ ...edit, retail: undefined })}>
                  Remove store price
                </Button>
              </div>
            )}
            {edit.product && (
              <div className="hint">
                {productSize(edit.product)}
                {edit.product.finish && ` · ${edit.product.finish}`}
                <br />
                {edit.product.basis} ·{' '}
                <a className="collection-link" href={edit.product.source} target="_blank" rel="noreferrer">
                  Product source
                </a>
              </div>
            )}
            {edit.discogs && (
              <div className="hint">
                {edit.discogs.artist} · {edit.discogs.edition} · {edit.discogs.format}
                <br />
                {edit.discogs.label} ·{' '}
                <a
                  className="collection-link"
                  href={`https://www.discogs.com/release/${edit.discogs.releaseId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View release on Discogs
                </a>
              </div>
            )}
            {edit.bggCheck && (
              <div className="hint">
                {checkNotes[edit.bggCheck]} · {edit.id}
                <label className="checkbox">
                  <input type="checkbox" name="verified" />I verified ownership and quantity for this entry
                </label>
              </div>
            )}
            <label className="file-drop">
              <FileUp size={18} /> Attach redacted photos or PDF
              <input
                type="file"
                accept="image/png,image/jpeg,application/pdf"
                multiple
                onChange={attach}
                disabled={busy}
              />
            </label>
            <p className="hint">
              Only add files you want in the local project and backup. Image metadata is removed. PDFs are
              copied as-is.
            </p>
            {edit.evidence.map((f, n) => (
              <div className="list-row" key={n}>
                <Button
                  variant="ghost"
                  onClick={() => download(new Blob([decode(f.content)]), `${edit.id}-${n + 1}.${f.ext}`)}
                >
                  Evidence {n + 1} · {f.ext.toUpperCase()}
                </Button>
                <IconButton
                  title="Remove attachment"
                  onClick={() => setEdit({ ...edit, evidence: edit.evidence.filter((_, j) => j !== n) })}
                >
                  <X />
                </IconButton>
              </div>
            ))}
            {problem && <p role="alert">{problem}</p>}
            <div className="dialog-actions">
              {doc.inventory.some((a) => a.id === edit.id) && (
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => {
                    if (
                      !window.confirm(
                        'Remove this record and its evidence from the inventory? Layouts will stay unchanged.',
                      )
                    )
                      return
                    update((p) => {
                      p.inventory = p.inventory.filter((a) => a.id !== edit.id)
                      for (const l of p.layouts)
                        for (const i of l.items) if (i.inventoryId === edit.id) delete i.inventoryId
                    })
                    setEdit(undefined)
                  }}
                >
                  <Trash2 />
                  Remove
                </Button>
              )}
              <Button type="submit" variant="primary" disabled={busy}>
                Keep record
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  )
}
