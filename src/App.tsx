import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Archive,
  ArrowDownToLine,
  ArrowUpFromLine,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Compass,
  CopyPlus,
  Crosshair,
  DoorOpen,
  Eye,
  EyeOff,
  FilePlus2,
  FolderOpen,
  Footprints,
  Home,
  Layers,
  LockKeyhole,
  Maximize,
  Minus,
  Mouse,
  PanelLeft,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  Scan,
  Search,
  Shapes,
  SquareDashed,
  SquareStack,
  StepForward,
  Tablet,
  Trees,
  Undo2,
  X,
} from 'lucide-react'
import {
  cancelled,
  downloadWalkthrough,
  loadLocal,
  message,
  openProject,
  saveProject,
  sharing,
  sharingInfo,
  stopSharing,
  viewing,
  type Loaded,
  type Target,
} from './files.ts'
import {
  createItem,
  alignStairs,
  fork,
  kinds,
  levelNames,
  parseLength,
  shelfDefaults,
  type Item,
  type Kind,
  type Mode,
  type Project,
  type Room,
  type Scope,
  type Selection,
} from './model.ts'
import { Inspector, selectedRoom, transform, type Edit } from './Inspector.tsx'
import { Inventory } from './inventory.tsx'
import { Button, IconButton, Modal } from './ui.tsx'
import { Plan } from './Plan.tsx'
import { View3D, type ViewActions } from './View3D.tsx'
import { AreaNote } from './AreaNote.tsx'
import './styles.css'

const order: Scope[] = ['all', 'upper', 'main', 'lower', 'front', 'yard']
const levelIcons = {
  all: Layers,
  main: Home,
  upper: ArrowUpFromLine,
  lower: ArrowDownToLine,
  front: DoorOpen,
  yard: Trees,
}
const views = [
  { id: 'plan', name: 'Plan', icon: SquareDashed },
  { id: 'orbit', name: '3D', icon: Box },
  { id: 'walk', name: 'Walk', icon: Footprints },
] as const
type Frame = { doc: Project; layoutId: string }
const first = (doc: Project, level: Scope) =>
  doc.rooms.find((r) => level === 'all' || r.level === level) ?? doc.rooms[0]
const activeLayout = (frame: Frame) =>
  frame.doc.layouts.find((l) => l.id === frame.layoutId) ?? frame.doc.layouts[0]

function Logo() {
  return (
    <div className="logo">
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <rect className="logo-tile" width="40" height="40" rx="9.5" />
        <path className="logo-chimney" d="M26.6 14V8.6h3.8v8.7z" />
        <path className="logo-house" d="M20 7.6 34.4 19.4H32v12.4H8V19.4H5.6z" />
        <path className="logo-tile" d="M12.2 31.8v-7.4a2.9 2.9 0 0 1 5.8 0v7.4z" />
        <rect className="logo-window" x="22" y="21.6" width="6.4" height="5.8" rx="0.8" />
      </svg>
      <span>
        Home <i>Layout</i>
      </span>
    </div>
  )
}

function AddItem({
  room,
  rooms,
  add,
  close,
}: {
  room: Room
  rooms: Room[]
  add: (item: Item) => void
  close: () => void
}) {
  const [kind, setKind] = useState<Kind>('box'),
    [error, setError] = useState('')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const target = rooms.find((r) => r.id === data.get('room'))!
    const [w, d, h] = ['width', 'depth', 'height'].map((k) => parseLength(String(data.get(k))))
    if (!w || !d || !h || Math.min(w, d, h) <= 0) {
      setError('Use positive dimensions in inches or feet and inches.')
      return
    }
    add(createItem(target, kind, String(data.get('name')).trim() || kinds[kind], w, d, h))
  }
  return (
    <Modal
      title="Try a new item"
      description="Use outside dimensions, including handles. New items are proposals and do not enter your inventory."
      close={close}
    >
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="full">
            Name
            <input maxLength={160} name="name" placeholder="e.g. Reading chair" autoFocus />
          </label>
          <label>
            Room
            <select name="room" defaultValue={room.id}>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Shape
            <select name="kind" value={kind} onChange={(e) => setKind(e.currentTarget.value as Kind)}>
              {Object.entries(kinds).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div key={kind} className="form-grid three">
          {['width', 'depth', 'height'].map((field, j) => (
            <label key={field}>
              {field[0].toUpperCase() + field.slice(1)}
              <input required name={field} defaultValue={`${(shelfDefaults[kind] ?? [32, 32, 30])[j]}"`} />
            </label>
          ))}
        </div>
        <p className="hint">
          Enter 36 for 36 inches, or 3' 1/2" for three feet and half an inch. The starting sizes above are
          examples.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="dialog-actions">
          <Button onClick={close}>Cancel</Button>
          <Button type="submit" variant="primary">
            <Plus />
            Place on plan
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function Help({ close }: { close: () => void }) {
  return (
    <Modal
      title="Working with your space"
      description="The model is a planning aid, not a survey or delivery guarantee."
      close={close}
    >
      <div className="help-copy">
        <h3>Plan & measure</h3>
        <p>
          North up puts the street on the left. Front down puts it at the bottom, the way you walk in. Select
          a room to adjust its size. The south and west edges stay fixed. Plan changes to the structure apply
          to every layout. Mark a dimension as measured or compare it with another reading using its circle.
        </p>
        <p>
          <b>○</b> Estimated · <b>◌</b> Published size · <b>◉</b> Measured · <b>✓</b> Checked. Targets: ½ inch
          for spans, ¼ inch at openings. Check every tight space on site.
        </p>
        <p>
          The square footage under the floor’s name counts finished floors to the outside of the walls. Select
          it for each floor, the garage and the yard.
        </p>
        <h3>Try a purchase</h3>
        <p>
          Choose Plan, then add or drag an item. Hold Alt for fine movement or Shift to pan. Your first
          furniture edit makes a separate layout. Use the layout selector to return to the original. Measure
          between any two points in Plan.
        </p>
        <h3>Explore</h3>
        <p>
          In 3D drag to orbit, right-drag to pan and scroll to zoom. In Walk, drag to look around. Use WASD to
          move, arrows to turn or advance, Escape to leave. Select any room to jump there.
        </p>
        <h3>Local files</h3>
        <p>
          Save writes to the open project. Save as makes a separate file. Keep private copies off-site.
          Inventory exports include any purchase details you enter, not proposed furniture. The read-only
          viewer does not include inventory.
        </p>
      </div>
      <div className="dialog-actions">
        <Button variant="primary" onClick={close}>
          Got it
        </Button>
      </div>
    </Modal>
  )
}

function HostAccess({ original }: { original: boolean }) {
  const [info, setInfo] = useState<Awaited<ReturnType<typeof sharingInfo>>>()
  const [problem, setProblem] = useState('')
  const [stopped, setStopped] = useState(false)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  async function update(publicViewing?: boolean) {
    setProblem('')
    setBusy(true)
    try {
      setInfo(await sharingInfo(publicViewing))
    } catch (error) {
      setProblem(message(error))
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    void update()
  }, [])
  async function saveCopy() {
    setProblem('')
    try {
      await downloadWalkthrough()
    } catch (error) {
      setProblem(message(error))
    }
  }
  async function stop() {
    try {
      await stopSharing()
      setInfo(undefined)
      setStopped(true)
      setOpen(false)
    } catch (error) {
      setProblem(message(error))
    }
  }
  if (stopped) return <small>Sharing off</small>
  return (
    <>
      <Button
        variant={info?.publicViewing ? 'danger' : 'tinted'}
        className="connect-device"
        onClick={() => {
          setOpen(true)
          void update()
        }}
        aria-label="Connect"
      >
        <Tablet />
        <span>{info?.publicViewing ? 'Connect · Public' : 'Connect'}</span>
      </Button>
      {open && (
        <Modal
          title="Walkthrough sharing"
          close={() => setOpen(false)}
          description={
            original
              ? 'Share the last saved layout, room labels and framed art. The editor, inventory, evidence and notes stay on this PC.'
              : 'Sharing and downloads use the saved project in the original Space folder, not the different file you opened.'
          }
        >
          {info && (
            <>
              <div className="connection-info">
                <span>Home Wi-Fi · read-only</span>
                <strong>{info.url}</strong>
              </div>
              <div className="connection-info">
                <b>{info.publicViewing ? 'Public viewing is on' : 'Public viewing is off'}</b>
                {info.publicViewing && (
                  <>
                    <strong>http://YOUR-PUBLIC-IP:{new URL(info.url).port}/</strong>
                    <span>Use your router’s public address or hostname, not the Wi-Fi address above.</span>
                  </>
                )}
                <span>
                  With port forwarding, anyone can view and copy the layout while public viewing is on. HTTP
                  is not encrypted. Public viewing turns off when the server restarts.
                </span>
                <Button
                  disabled={busy}
                  variant={info.publicViewing ? 'primary' : 'line'}
                  onClick={() => update(!info.publicViewing)}
                >
                  {info.publicViewing ? 'Turn off public viewing' : 'Enable public viewing'}
                </Button>
              </div>
              <p>Refresh for saved changes. A downloaded copy works offline and can’t be revoked.</p>
              <Button onClick={saveCopy}>
                <ArrowDownToLine />
                Download read-only HTML
              </Button>
            </>
          )}
          {problem && <p role="alert">{problem}</p>}
          <div className="dialog-actions">
            {info && (
              <Button variant="danger" disabled={busy} onClick={stop}>
                Stop sharing
              </Button>
            )}
            <Button onClick={() => setOpen(false)}>Done</Button>
          </div>
        </Modal>
      )}
    </>
  )
}

// Which way up the plan is drawn. The browser remembers it, unless it keeps nothing for this page.
const facing = 'home-layout-front-down'
function keptFacing() {
  try {
    return localStorage.getItem(facing) === 'yes'
  } catch {
    return false
  }
}
const directions = [
  { down: false, name: 'North up', icon: Compass, title: 'North at the top, street on the left' },
  {
    down: true,
    name: 'Front down',
    icon: DoorOpen,
    title: 'Front of the house at the bottom, as you walk in',
  },
]

function App() {
  const [frame, setFrame] = useState<Frame>(),
    [saved, setSaved] = useState<Project>()
  const before = useRef<Frame[]>([]),
    after = useRef<Frame[]>([]),
    target = useRef<Target | undefined>(undefined)
  const [busy, setBusy] = useState(true),
    [notice, setNotice] = useState(''),
    [problem, setProblem] = useState('')
  const [scope, setScope] = useState<Scope>('main'),
    [mode, setMode] = useState<Mode>('orbit')
  const [inventory, setInventory] = useState(false),
    [measuring, setMeasuring] = useState(false),
    [labels, setLabels] = useState(true),
    [frontDown, setFrontDown] = useState(keptFacing)
  const [selection, setSelection] = useState<Selection | null>(null),
    [focus, setFocus] = useState<string>()
  const [start, setStart] = useState(''),
    [current, setCurrent] = useState('')
  const [grouped, setGrouped] = useState(true),
    [nav, setNav] = useState(() => window.innerWidth > 700)
  const [modal, setModal] = useState<'help' | 'add' | 'copy' | 'survey'>()
  const [layoutName, setLayoutName] = useState('')
  const [find, setFind] = useState('')
  const displayed = useMemo(() => {
    if (!frame) return
    const l = activeLayout(frame)
    return l.showCars ? l : { ...l, items: l.items.filter((i) => i.kind !== 'sedan') }
  }, [frame])
  const fileInput = useRef<HTMLInputElement>(null),
    actions = useRef<ViewActions | null>(null)
  const dirty = !!frame && saved !== frame.doc

  function accept(result: Loaded) {
    const { doc } = result
    setFrame({ doc, layoutId: doc.selectedLayout ?? doc.layouts[0].id })
    target.current = result.target
    setSaved(doc)
    before.current = []
    after.current = []
    setSelection(null)
    setFocus(undefined)
    setFind('')
    setScope(first(doc, 'main').level)
    setMode('orbit')
    setStart(first(doc, 'main').id)
    setMeasuring(false)
    setInventory(false)
    setProblem('')
  }
  function error(e: unknown) {
    if (!cancelled(e)) setProblem(message(e))
  }
  useEffect(() => {
    loadLocal()
      .then((result) => {
        if (result) accept(result)
      })
      .catch(error)
      .finally(() => setBusy(false))
  }, [])
  useEffect(() => {
    const screen = window.matchMedia('(max-width: 700px)')
    const fit = () => setNav(!screen.matches)
    screen.addEventListener('change', fit)
    return () => screen.removeEventListener('change', fit)
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4500)
    return () => window.clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  async function open(file?: File) {
    if (!file && dirty && !window.confirm('Open another project and leave these unsaved changes?')) return
    if (!file && !window.showOpenFilePicker) {
      fileInput.current?.click()
      return
    }
    setBusy(true)
    try {
      accept(await openProject(file))
    } catch (e) {
      error(e)
    } finally {
      setBusy(false)
    }
  }
  async function save(as = false) {
    if (viewing || !frame || busy) return
    setBusy(true)
    try {
      const dest = await saveProject(
        { ...frame.doc, selectedLayout: frame.layoutId },
        as ? undefined : target.current,
      )
      target.current = dest
      setProblem('')
      if (dest.type === 'download') {
        setNotice('Download requested. Keep the JSON file to reopen your changes.')
        return
      }
      setSaved(frame.doc)
      setNotice(as ? 'Working in the new local copy.' : 'Saved on this computer.')
    } catch (e) {
      error(e)
    } finally {
      setBusy(false)
    }
  }
  function undo(redo = false) {
    const from = redo ? after : before,
      to = redo ? before : after
    if (!frame || !from.current.length) return
    to.current.push(frame)
    const next = from.current.pop()!
    setFrame(next)
    setSelection(null)
    setFocus(undefined)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        document.querySelector('[role=dialog]') ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 's') {
          e.preventDefault()
          void save(e.shiftKey)
        }
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault()
          undo(e.shiftKey)
        }
        if (e.key.toLowerCase() === 'y') {
          e.preventDefault()
          undo(true)
        }
      }
      if (e.key === 'Escape') {
        if (mode === 'walk') setMode('orbit')
        else if (measuring) setMeasuring(false)
        else if (selection) setSelection(null)
        else setFocus(undefined)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const picker = (
    <input
      type="file"
      hidden
      accept=".json"
      ref={fileInput}
      onChange={(e) => {
        const file = e.currentTarget.files?.[0]
        if (file) void open(file)
        e.currentTarget.value = ''
      }}
    />
  )
  if (!frame || !displayed)
    return (
      <div className="welcome">
        {!viewing && picker}
        <Logo />
        <h1>{busy ? 'Opening your space…' : viewing ? 'Walkthrough unavailable' : 'Open a local project'}</h1>
        {!busy && !viewing && (
          <>
            <p>Select your .studio.json file. Your layout and inventory stay on this computer.</p>
            <Button variant="primary" onClick={() => open()}>
              <FolderOpen />
              Open project
            </Button>
          </>
        )}
        {problem && <p role="alert">{problem}</p>}
        {!busy && viewing && <Button onClick={() => window.location.reload()}>Try again</Button>}
      </div>
    )
  const doc = frame.doc,
    layout = displayed,
    baseline = doc.layouts[0]
  const room = selectedRoom(doc, layout, selection)
  const scoped = doc.rooms.filter((r) => scope === 'all' || r.level === scope)
  const connections = doc.stairs.filter((s) => scoped.some((r) => r.id === s.low || r.id === s.high))
  const focused = doc.rooms.find((r) => r.id === focus)
  const active = room ?? focused ?? scoped[0] ?? doc.rooms[0]
  const walking = mode === 'walk'
  const here = doc.rooms.find((r) => r.id === current) ?? active
  const measured = Object.values(doc.checks).length
  const shown = doc.rooms.filter((r) => r.name.toLowerCase().includes(find.trim().toLowerCase()))
  const edit: Edit = (fn, layoutOnly = false) => {
    if (viewing) return
    const next = structuredClone(doc)
    let l = next.layouts.find((a) => a.id === layout.id)!
    if (layoutOnly && l.id === baseline.id) {
      l = fork(next, l.id, `Option ${next.layouts.length}`)
      setNotice(`Original preserved. Editing ${l.name}.`)
    }
    try {
      fn(next, l)
      alignStairs(next)
    } catch (e) {
      error(e)
      return
    }
    before.current.push(frame)
    if (before.current.length > 45) before.current.shift()
    after.current = []
    const nextRoom = selectedRoom(next, l, selection)
    if (nextRoom && room && nextRoom.id !== room.id) {
      setScope(nextRoom.level)
      setFocus(nextRoom.id)
    }
    setFrame({ doc: next, layoutId: l.id })
  }
  function changeLevel(v: Scope) {
    if (window.innerWidth <= 700) setNav(false)
    if (walking && v !== 'all') {
      walk(first(doc, v))
      return
    }
    setScope(v)
    setSelection(null)
    setFocus(undefined)
    setMeasuring(false)
    setFind('')
    setStart(first(doc, v).id)
    if (v === 'all' || walking) setMode('orbit')
  }
  function pick(s: Selection | null) {
    if (viewing) {
      const r = selectedRoom(doc, layout, s)
      if (r) {
        isolate(r)
        if (window.innerWidth <= 700) setNav(false)
      }
      return
    }
    setSelection(s)
    if (!s) return
    if (window.innerWidth <= 930) setNav(false)
    const r = selectedRoom(doc, layout, s)
    if (r && r.level !== scope && scope !== 'all') setScope(r.level)
    if (r && focus && focus !== r.id) setFocus(r.id)
    if (s.type === 'stair') setFocus(undefined)
  }
  function walk(r: Room) {
    if (window.innerWidth <= (viewing ? 930 : 700)) setNav(false)
    if (walking && start === r.id) actions.current?.reset()
    setStart(r.id)
    setCurrent(r.id)
    setMode('walk')
    setMeasuring(false)
    setSelection(null)
    setScope(r.level)
    setFocus(undefined)
    setFind('')
  }
  function to(v: Mode) {
    if (v === 'walk') {
      walk(active)
      return
    }
    if (walking) {
      setScope(here.level)
      if (viewing) setFocus(here.id)
    }
    if (v === 'plan' && scope === 'all') setScope(active.level)
    setMode(v)
    setMeasuring(false)
  }
  function face(down: boolean) {
    setFrontDown(down)
    try {
      localStorage.setItem(facing, down ? 'yes' : 'no')
    } catch {
      // Private windows and some file viewers keep nothing. The switch still works.
    }
  }
  function isolate(r?: Room) {
    if (r) setScope(r.level)
    setFocus(r?.id)
    setMeasuring(false)
  }
  function dragItem(i: Item, x: number, z: number) {
    edit((_, l) => transform(l, i.id, grouped, x, z), true)
  }
  function copy() {
    const next = structuredClone(doc)
    const copy = fork(next, layout.id, layoutName.trim())
    before.current.push({ doc, layoutId: layout.id })
    after.current = []
    setFrame({ doc: next, layoutId: copy.id })
    setModal(undefined)
  }
  const add = (r: Room) => {
    setSelection({ type: 'room', id: r.id })
    setModal('add')
  }
  const close = () => setModal(undefined)
  return (
    <div className={`studio ${viewing ? 'viewer' : ''}`}>
      {!viewing && picker}
      <header className="topbar">
        <Logo />
        {viewing ? (
          <>
            <span className="viewer-label">
              <LockKeyhole size={15} />
              Read-only
            </span>
            <Button variant="line" onClick={() => window.location.reload()}>
              Refresh
            </Button>
          </>
        ) : (
          <>
            <div className="document-title">
              <b>{doc.name}</b>
              <small>
                {dirty
                  ? 'Unsaved changes'
                  : target.current?.type === 'download'
                    ? 'Local copy'
                    : 'Local file'}
              </small>
            </div>
            <nav className="primary-tabs" aria-label="Workspace">
              <button aria-pressed={!inventory} onClick={() => setInventory(false)}>
                <Shapes />
                Design
              </button>
              <button
                aria-pressed={inventory}
                onClick={() => {
                  if (walking) to('orbit')
                  setInventory(true)
                }}
              >
                <Archive />
                Inventory
              </button>
            </nav>
            <div className="top-actions">
              <IconButton title="Undo (Ctrl+Z)" onClick={() => undo()} disabled={!before.current.length}>
                <Undo2 />
              </IconButton>
              <IconButton title="Redo (Ctrl+Y)" onClick={() => undo(true)} disabled={!after.current.length}>
                <Redo2 />
              </IconButton>
              {sharing && <HostAccess original={target.current?.type === 'desktop'} />}
              <span className="bar-divider" />
              <IconButton title="Open project" disabled={busy} onClick={() => open()}>
                <FolderOpen />
              </IconButton>
              <div className="save-actions">
                <Button variant="primary" disabled={busy} onClick={() => save()}>
                  <Save />
                  <span>{busy ? 'Saving…' : 'Save'}</span>
                </Button>
                <IconButton
                  title="Save as a new file"
                  variant="primary"
                  disabled={busy}
                  onClick={() => save(true)}
                >
                  <FilePlus2 />
                </IconButton>
              </div>
              <IconButton title="Quick guide" onClick={() => setModal('help')}>
                <CircleHelp />
              </IconButton>
            </div>
          </>
        )}
      </header>
      {inventory ? (
        <Inventory doc={doc} update={edit} report={setNotice} />
      ) : (
        <div className="workspace">
          {nav && (
            <aside className="explorer">
              <div className="nav-head">
                <span className="eyebrow">Navigator</span>
                <IconButton title="Hide navigator" onClick={() => setNav(false)}>
                  <PanelLeft />
                </IconButton>
              </div>
              <div className="level-list">
                {order.map((id) => {
                  const Icon = levelIcons[id]
                  if (id !== 'all' && !doc.rooms.some((r) => r.level === id)) return null
                  const chosen = id === (walking ? here.level : scope)
                  return (
                    <button key={id} aria-pressed={chosen} onClick={() => changeLevel(id)}>
                      <Icon />
                      {levelNames[id]}
                      {chosen && <ChevronRight className="end" />}
                    </button>
                  )
                })}
              </div>
              <div className="space-list">
                <div className="nav-head">
                  <span className="eyebrow">Spaces</span>
                  <small>{find ? shown.length : walking ? doc.rooms.length : scoped.length}</small>
                </div>
                <label className="search">
                  <Search />
                  <input
                    value={find}
                    placeholder="Find a room"
                    aria-label="Find a room"
                    onChange={(e) => setFind(e.target.value)}
                  />
                  {find && (
                    <button aria-label="Clear search" onClick={() => setFind('')}>
                      <X />
                    </button>
                  )}
                </label>
                <div className="rooms">
                  {(find ? shown : walking ? doc.rooms : scoped).map((r) => (
                    <button
                      key={r.id}
                      aria-pressed={walking ? here.id === r.id : active.id === r.id && !!(room || focus)}
                      onClick={() => {
                        if (walking) walk(r)
                        else {
                          pick({ type: 'room', id: r.id })
                          setFind('')
                        }
                      }}
                    >
                      <span className="space-dot" />
                      <span>{r.name}</span>
                      {!walking && <small>{layout.items.filter((i) => i.room === r.id).length || '–'}</small>}
                    </button>
                  ))}
                  {find && !shown.length && <small>No matching rooms</small>}
                  {!viewing &&
                    !walking &&
                    !find &&
                    connections.map((s) => (
                      <button
                        key={s.id}
                        aria-pressed={selection?.id === s.id}
                        onClick={() => pick({ type: 'stair', id: s.id })}
                      >
                        <StepForward size={13} />
                        <span>{s.name}</span>
                      </button>
                    ))}
                </div>
              </div>
              {!viewing && (
                <div className="layouts">
                  <div className="nav-head">
                    <span className="eyebrow">Layout</span>
                    <IconButton
                      title="Copy layout"
                      onClick={() => {
                        setLayoutName(`Option ${doc.layouts.length}`)
                        setModal('copy')
                      }}
                    >
                      <CopyPlus />
                    </IconButton>
                  </div>
                  <label className="layout-choice">
                    {layout.id === baseline.id ? <LockKeyhole /> : <SquareStack />}
                    <select
                      aria-label="Current layout"
                      value={layout.id}
                      onChange={(e) => {
                        setFrame({ ...frame, layoutId: e.target.value })
                        setSelection(null)
                      }}
                    >
                      {doc.layouts.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <small>
                    {layout.id === baseline.id
                      ? 'Furniture edits create a copy.'
                      : 'Trying changes on a copy.'}
                  </small>
                </div>
              )}
            </aside>
          )}
          <main className={`stage ${walking ? 'walk' : ''}`}>
            <div className="stage-head">
              {!nav && (
                <IconButton title="Show navigator" className="floater" onClick={() => setNav(true)}>
                  <PanelLeft />
                </IconButton>
              )}
              <div className="mode-switch floater" aria-label="View">
                {views.map(({ id, name, icon: Icon }) => (
                  <button key={id} aria-pressed={mode === id} onClick={() => to(id)}>
                    <Icon />
                    {name}
                  </button>
                ))}
              </div>
              {!walking && (
                <div className="stage-tools">
                  <IconButton
                    title={labels ? 'Hide labels' : 'Show labels'}
                    className="floater"
                    onClick={() => setLabels(!labels)}
                  >
                    {labels ? <Eye /> : <EyeOff />}
                  </IconButton>
                  {mode === 'plan' && (
                    <div className="mode-switch turn-switch floater" role="group" aria-label="Plan direction">
                      {directions.map(({ down, name, icon: Icon, title }) => (
                        <button
                          key={name}
                          title={title}
                          aria-label={name}
                          aria-pressed={frontDown === down}
                          onClick={() => face(down)}
                        >
                          <Icon />
                          <span>{name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <Button
                    className="floater"
                    aria-label="Measure"
                    variant={measuring ? 'tinted' : 'ghost'}
                    aria-pressed={measuring}
                    onClick={() => {
                      to('plan')
                      setMeasuring(!measuring)
                    }}
                  >
                    <Ruler />
                    <span>Measure</span>
                  </Button>
                  {!viewing && (
                    <Button variant="primary" onClick={() => add(active)}>
                      <Plus />
                      <span>Add item</span>
                    </Button>
                  )}
                </div>
              )}
              {walking && (
                <div className="floater walking-here">
                  <Footprints size={16} />
                  {here.name}
                </div>
              )}
            </div>
            {!walking && (
              <div className="stage-label">
                {focus ? (
                  <button className="back-link" onClick={() => isolate()}>
                    {levelNames[scope]} <ChevronRight size={13} />
                  </button>
                ) : null}
                <h1>{focused?.name ?? levelNames[scope]}</h1>
                {/* Out of the way while measuring, so the tape can start anywhere. */}
                {mode === 'plan' && !measuring && (
                  <AreaNote doc={doc} items={layout.items} scope={scope} room={focused} />
                )}
                {!viewing && (
                  <button className="rough" onClick={() => setModal('survey')}>
                    <Scan size={14} />
                    Draft measurements
                  </button>
                )}
              </div>
            )}
            {mode === 'plan' ? (
              <Plan
                key={`${scope}-${focus}`}
                doc={doc}
                items={layout.items}
                scope={scope}
                focus={focus}
                selection={selection}
                labels={labels}
                measuring={measuring}
                readOnly={viewing}
                grouped={grouped}
                frontDown={frontDown}
                pick={pick}
                dragItem={dragItem}
                actions={actions}
              />
            ) : (
              <View3D
                doc={doc}
                items={layout.items}
                scope={scope}
                walk={walking}
                focus={focus}
                start={start}
                labels={labels}
                selected={selection}
                pick={pick}
                travel={setCurrent}
                actions={actions}
                fail={(text) => {
                  setProblem(text)
                  to('plan')
                }}
              />
            )}
            <div className="bottom-guide">
              {walking ? (
                <>
                  <span className="keyboard-help">
                    <b>W A S D</b> Move
                  </span>
                  <span className="touch-help">Hold pad to move</span>
                  <span className="look-help">
                    <Mouse />
                    Drag to look
                  </span>
                  <button onClick={() => to('orbit')}>
                    Exit walk <b className="keyboard-help">Esc</b>
                  </button>
                </>
              ) : measuring ? (
                <>
                  <span>Pick two points on the plan</span>
                  <button onClick={() => setMeasuring(false)}>
                    Done <Check />
                  </button>
                </>
              ) : mode === 'orbit' ? (
                <>
                  <span>
                    <Mouse />
                    Drag to orbit
                  </span>
                  <span className="keyboard-help">Scroll to zoom</span>
                  <span className="touch-help">Pinch to zoom</span>
                  <span>{viewing ? 'Tap a room' : 'Select to edit'}</span>
                </>
              ) : (
                <>
                  <span>{frontDown ? 'Front ↓' : 'North ↑'}</span>
                  <span>{viewing ? 'Drag to pan' : 'Drag furniture'}</span>
                  <span>{viewing ? 'Pinch to zoom' : 'Shift + drag to pan'}</span>
                </>
              )}
            </div>
            <div className="view-buttons floater">
              {!walking && (
                <>
                  <IconButton title="Zoom in" onClick={() => actions.current?.zoom(1.2)}>
                    <Plus />
                  </IconButton>
                  <IconButton title="Zoom out" onClick={() => actions.current?.zoom(1 / 1.2)}>
                    <Minus />
                  </IconButton>
                </>
              )}
              <IconButton title="Reset view" onClick={() => actions.current?.reset()}>
                {walking ? <RotateCcw /> : <Maximize />}
              </IconButton>
            </div>
            {walking && <Crosshair className="aim" size={15} />}
          </main>
          {selection && !walking && (
            <Inspector
              room={room}
              selection={selection}
              layout={layout}
              doc={doc}
              edit={edit}
              pick={pick}
              focus={focus}
              isolate={isolate}
              walk={walk}
              add={add}
              plan={() => to('plan')}
              grouped={grouped}
              toggleGroup={setGrouped}
            />
          )}
        </div>
      )}
      {modal === 'help' && <Help close={close} />}
      {modal === 'survey' && (
        <Modal
          title="Measurement status"
          description="The model combines sketch estimates, product sizes and on-site readings. Never infer an exact purchase clearance from the drawing alone."
          close={close}
        >
          <div className="reading">
            <div>
              <small>Recorded</small>
              <strong>{measured}</strong>
            </div>
            <div>
              <small>Compared</small>
              <strong>{Object.values(doc.checks).filter((c) => c.independent !== undefined).length}</strong>
            </div>
          </div>
          <p className="hint">
            Select a room and press a circle beside a dimension to log a reading. For rooms, aim for ½ inch or
            better. Check openings within ¼ inch. Verify a separate diagonal and the narrowest parts of the
            stairs.
          </p>
          {doc.rooms
            .filter((r) => r.spans.length)
            .map((r) => (
              <button
                key={r.id}
                className="line-item"
                onClick={() => {
                  pick({ type: 'room', id: r.id })
                  isolate(r)
                  to('plan')
                  close()
                }}
              >
                {r.name} · reference spans <ChevronRight />
              </button>
            ))}
          <div className="dialog-actions">
            <Button onClick={close}>Close</Button>
          </div>
        </Modal>
      )}
      {modal === 'copy' && (
        <Modal
          title="Copy layout"
          description="Keep the current arrangement and edit a separate furniture layout. Room dimensions are shared."
          close={close}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (layoutName.trim()) copy()
            }}
          >
            <label className="stacked">
              Layout name
              <input
                autoFocus
                value={layoutName}
                onChange={(e) => setLayoutName(e.target.value)}
                maxLength={100}
              />
            </label>
            <div className="dialog-actions">
              <Button onClick={close}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={!layoutName.trim()}>
                Create copy
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {modal === 'add' && (
        <AddItem
          room={active}
          rooms={doc.rooms}
          close={close}
          add={(i) => {
            edit((_, l) => {
              l.items.push(i)
            }, true)
            const r = doc.rooms.find((r) => r.id === i.room)!
            setScope(r.level)
            setFocus(r.id)
            setSelection({ type: 'item', id: i.id })
            setMode('plan')
            setMeasuring(false)
            close()
          }}
        />
      )}
      {(problem || notice) && (
        <div className="toast" role={problem ? 'alert' : 'status'}>
          {problem || notice}
          <IconButton
            title="Dismiss message"
            onClick={() => {
              setProblem('')
              setNotice('')
            }}
          >
            <X />
          </IconButton>
        </div>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
