import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  DoorOpen,
  Focus,
  Footprints,
  Move,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  TriangleAlert,
  X,
} from 'lucide-react'
import { useState } from 'react'
import {
  applyReading,
  feet,
  finishes,
  inches,
  kinds,
  isCloset,
  laserLength,
  levelNames,
  minWidth,
  outside,
  productSize,
  setRoomDimension,
  sideNames,
  snap,
  uid,
  type Item,
  type Layout,
  type Opening,
  type Project,
  type Reading,
  type Room,
  type Selection,
  type Stair,
} from './model.ts'
import { gaps, horizontal, inside, itemIssues, rad, roomIssues, stairPath, wallLength } from './geometry.ts'
import { Button, CheckedLength, IconButton, ValueField } from './ui.tsx'

export type Edit = (change: (p: Project, l: Layout) => void, layoutOnly?: boolean) => void
type Props = {
  doc: Project
  layout: Layout
  selection: Selection
  edit: Edit
  room?: Room
  grouped: boolean
  toggleGroup: (v: boolean) => void
  pick: (s: Selection | null) => void
  focus?: string
  isolate: (r?: Room) => void
  walk: (r: Room) => void
  plan: () => void
  add: (r: Room) => void
}

export function transform(layout: Layout, id: string, grouped: boolean, dx: number, dz: number, angle = 0) {
  const pivot = layout.items.find((i) => i.id === id)!
  const cx = pivot.x + (pivot.arm ?? 0) * Math.sin(rad(pivot.r)),
    cz = pivot.z - (pivot.arm ?? 0) * Math.cos(rad(pivot.r))
  const sin = Math.sin(rad(angle)),
    cos = Math.cos(rad(angle))
  for (const i of layout.items) {
    if (i.id !== id && (!grouped || !pivot.group || i.group !== pivot.group || i.room !== pivot.room))
      continue
    const x = i.x - cx,
      z = i.z - cz
    i.x = snap(cx + dx + cos * x - sin * z)
    i.z = snap(cz + dz + sin * x + cos * z)
    i.r = (i.r + angle + 360) % 360
  }
}
export function selectedRoom(doc: Project, layout: Layout, selection: Selection | null) {
  if (!selection) return
  if (selection.type === 'opening')
    return doc.rooms.find((r) => r.walls.some((w) => w.openings.some((o) => o.id === selection.id)))
  const roomId =
    selection.type === 'room' ? selection.id : layout.items.find((i) => i.id === selection.id)?.room
  return doc.rooms.find((r) => r.id === roomId)
}
function Warnings({ issues }: { issues: string[] }) {
  return issues.length ? (
    <div className="warnings">
      {issues.map((m, j) => (
        <span key={j}>
          <TriangleAlert size={15} />
          {m}
        </span>
      ))}
    </div>
  ) : null
}

const referenceLabels = {
  front: 'Tip mode · back braced',
  rear: 'Rear mode · body included',
  edge: 'Tip at start edge',
  unknown: 'Check position',
}
function LaserReadings({ room, doc, edit }: { room: Room; doc: Project; edit: Edit }) {
  if (!room.readings.length) return null
  return (
    <details className="laser-log">
      <summary>Laser readings · {room.readings.length}</summary>
      <p className="hint">
        Original display → span. Rear mode already includes the body. Only braced tip-mode shots add 115 mm.
        Confirm both endpoints before applying a span.
      </p>
      {room.readings.map((shot, index) => {
        const span = laserLength(shot)
        const asFront = laserLength({ ...shot, reference: 'front' })!
        return (
          <div className="laser-row" key={index}>
            <strong>{shot.label}</strong>
            <div>
              {feet(shot.len)} <span>→</span> {span === null ? `if braced: ${feet(asFront)}` : feet(span)}
            </div>
            <div className="row">
              <select
                aria-label={`Reference: ${shot.label}`}
                value={shot.reference}
                onChange={(e) => {
                  const ref = e.target.value as Reading['reference']
                  edit((p) => {
                    p.rooms.find((r) => r.id === room.id)!.readings[index].reference = ref
                  })
                }}
              >
                {Object.entries(referenceLabels).map(([key, text]) => (
                  <option key={key} value={key}>
                    {text}
                  </option>
                ))}
              </select>
              <select
                aria-label={`Apply ${shot.label}`}
                value=""
                disabled={span === null}
                onChange={(e) => {
                  const axis = e.target.value
                  if (axis === 'w' || axis === 'd' || axis === 'h')
                    edit((p) =>
                      applyReading(
                        p,
                        p.rooms.find((r) => r.id === room.id)!,
                        index,
                        axis,
                      ),
                    )
                }}
              >
                <option value="">Use as…</option>
                <option value="w" disabled={span !== null && span < minWidth(doc, room)}>
                  {room.widthLabel}
                </option>
                <option value="d">{room.depthLabel}</option>
                <option value="h">Ceiling</option>
              </select>
            </div>
          </div>
        )
      })}
    </details>
  )
}
function RoomControls({
  doc,
  room: r,
  layout,
  edit,
  focus,
  isolate,
  walk,
  pick,
  add,
}: Props & { room: Room }) {
  const locate = (p: Project) => p.rooms.find((a) => a.id === r.id)!
  const owned = layout.items.filter((i) => i.room === r.id)
  const parking = doc.layouts
    .find((l) => l.id === layout.id)
    ?.items.find((i) => i.kind === 'sedan' && i.room === r.id)
  const dim = (key: 'w' | 'd' | 'h' | 'y' | 'x' | 'z' | 'round', name: string, min = 1) => (
    <CheckedLength
      doc={doc}
      code={`${r.id}.${key}`}
      name={name}
      value={r[key]}
      min={min}
      update={edit}
      onValue={(v) =>
        edit((p) => {
          setRoomDimension(p, locate(p), key, v)
        })
      }
    />
  )
  const doors = r.walls.flatMap((w) => w.openings)
  const flights = doc.stairs.filter((s) => s.low === r.id || s.high === r.id)
  return (
    <>
      <div className="row split">
        <Button variant="tinted" onClick={() => isolate(focus ? undefined : r)}>
          <Focus />
          {focus ? 'Full level' : 'Isolate'}
        </Button>
        <Button variant="line" onClick={() => walk(r)}>
          <Footprints />
          Walk here
        </Button>
      </div>
      {r.note && <p className="hint">{r.note}</p>}
      {parking && (
        <label className="checkbox">
          <input
            type="checkbox"
            checked={layout.showCars}
            onChange={() =>
              edit((_, l) => {
                l.showCars = !l.showCars
              })
            }
          />
          Park {parking.name}
        </label>
      )}
      <Warnings issues={roomIssues(r, doc)} />
      <LaserReadings room={r} doc={doc} edit={edit} />
      <section>
        <h3>
          Dimensions <small>ft & in</small>
        </h3>
        <div className="fields">
          {dim('w', r.widthLabel, minWidth(doc, r))}
          {dim('d', r.depthLabel)}
          {dim('y', 'Floor height', -20000)}
          {dim(
            'h',
            outside(r) ? 'Reference height' : r.ceilingRise !== undefined ? 'High ceiling' : 'Ceiling',
          )}
          {r.ceilingRise !== undefined && (
            <CheckedLength
              name="Rise from front"
              doc={doc}
              update={edit}
              code={`${r.id}.ceilingRise`}
              value={r.ceilingRise}
              min={0}
              onValue={(v) =>
                edit((p) => {
                  if (v >= r.h) throw new Error('The rise must be less than the ceiling height.')
                  locate(p).ceilingRise = v
                })
              }
            />
          )}
          {r.streetDrop !== undefined && (
            <CheckedLength
              name="Drop to curb"
              doc={doc}
              update={edit}
              code={`${r.id}.streetDrop`}
              min={0}
              value={r.streetDrop}
              onValue={(v) =>
                edit((p) => {
                  locate(p).streetDrop = v
                })
              }
            />
          )}
          {r.lawnSlope &&
            (['rise', 'run'] as const).map((key) => (
              <CheckedLength
                key={key}
                name={
                  key === 'rise'
                    ? r.floor === 'mulch'
                      ? 'Rise to back wall'
                      : 'Rise to back lawn'
                    : 'Slope run'
                }
                doc={doc}
                update={edit}
                code={`${r.id}.lawnSlope.${key}`}
                value={r.lawnSlope![key]}
                onValue={(v) =>
                  edit((p) => {
                    if (key === 'run' && r.notch && v + r.notch.d > r.d)
                      throw new Error('The rise must start beyond the house.')
                    locate(p).lawnSlope![key] = v
                  })
                }
              />
            ))}
        </div>
        {r.rightLine && (
          <p className="hint">
            {r.rightLine} is shared. Width and south-edge edits move both exterior sections together.
          </p>
        )}
        {r.spans.map((span, j) => (
          <div className="fields span-pair" key={j}>
            <CheckedLength
              doc={doc}
              code={`${r.id}.span${j}`}
              name={span.name}
              value={span.len}
              update={edit}
              onValue={(v) =>
                edit((p) => {
                  locate(p).spans[j].len = v
                })
              }
            />
            <ValueField
              name="Start offset"
              value={span.off}
              commit={(v) =>
                edit((p) => {
                  locate(p).spans[j].off = v
                })
              }
            />
          </div>
        ))}
        <details>
          <summary>Position & alignment</summary>
          <div className="fields">
            {dim('x', 'South edge', -20000)}
            {dim('z', 'West edge', -20000)}
            {!!r.round && dim('round', 'Step radius', 0)}
          </div>
          <p className="hint">
            Offsets from the common plan origin. Main floor height is zero. Check adjoining spaces after an
            edit.
          </p>
        </details>
        <p className="hint">
          Select a circle to record an independent reading. Dimensions apply to all layouts.
        </p>
      </section>
      {(doors.length > 0 || flights.length > 0) && (
        <section>
          <h3>Openings & stairs</h3>
          {doors.map((o) => (
            <button key={o.id} className="line-item" onClick={() => pick({ type: 'opening', id: o.id })}>
              <DoorOpen />
              {o.name}
              <small>{inches(o.w)}</small>
              <ChevronRight />
            </button>
          ))}
          {flights.map((s) => (
            <button key={s.id} className="line-item" onClick={() => pick({ type: 'stair', id: s.id })}>
              {s.name}
              <small>{s.count} rises</small>
              <ChevronRight />
            </button>
          ))}
        </section>
      )}
      <section>
        <h3>
          In this space{' '}
          <IconButton title="Add item to room" onClick={() => add(r)}>
            <Plus />
          </IconButton>
        </h3>
        {owned.map((i) => (
          <button key={i.id} className="line-item" onClick={() => pick({ type: 'item', id: i.id })}>
            <span>{i.name}</span>
            <small>{inches(i.w)}</small>
            <ChevronRight />
          </button>
        ))}
        {!owned.length && (
          <Button onClick={() => add(r)}>
            <Plus />
            Add item
          </Button>
        )}
      </section>
    </>
  )
}

function ItemControls({
  doc,
  layout,
  room: r,
  edit,
  item: i,
  pick,
  grouped,
  toggleGroup,
  plan,
}: Props & { room: Room; item: Item }) {
  const mutate = (fn: (target: Item) => void) => edit((_, l) => fn(l.items.find((t) => t.id === i.id)!), true)
  const move = (dx: number, dz: number, deg = 0) =>
    edit((_, l) => transform(l, i.id, grouped, dx, dz, deg), true)
  const [rename, setRename] = useState(false)
  const moving =
    grouped && i.group ? layout.items.filter((o) => o.group === i.group && o.room === i.room) : [i]
  const issues = moving.flatMap((o) =>
    itemIssues(o, r, layout.items, doc.stairs, doc.rooms).map((text) =>
      o === i ? text : `${o.name}: ${text}`,
    ),
  )
  const edges = gaps(i, r)
  const owned = i.inventoryId ? doc.inventory.find((a) => a.id === i.inventoryId) : undefined
  const ref = owned?.product
  function dim(key: 'w' | 'd' | 'h' | 'y', title: string) {
    return (
      <CheckedLength
        name={title}
        code={`${layout.id}:${i.id}.${key}`}
        value={i[key]}
        doc={doc}
        spec={key !== 'y' && i.spec}
        update={edit}
        min={key === 'y' ? 0 : 1 / 16}
        foot={false}
        onValue={(v) =>
          mutate((t) => {
            t[key] = v
            if (key !== 'y') t.spec = false
          })
        }
      />
    )
  }
  return (
    <>
      <div className="row">
        <Button variant="tinted" onClick={plan}>
          <Move />
          Move in plan
        </Button>
        <IconButton title="Rename object" onClick={() => setRename((v) => !v)}>
          <Pencil />
        </IconButton>
        <IconButton
          title="Duplicate object"
          onClick={() => {
            const id = uid()
            edit(
              (_, l) =>
                l.items.push({
                  ...i,
                  id,
                  proposed: true,
                  inventoryId: undefined,
                  inside: undefined,
                  group: undefined,
                  x: i.x + 12,
                  z: i.z + 12,
                  name: `${i.name.slice(0, 152)} copy`,
                }),
              true,
            )
            pick({ type: 'item', id })
          }}
        >
          <Copy />
        </IconButton>
      </div>
      {rename && (
        <label className="stacked">
          Item name
          <input
            autoFocus
            defaultValue={i.name}
            maxLength={160}
            onBlur={(e) => {
              const n = e.target.value.trim()
              if (n && n !== i.name)
                mutate((t) => {
                  t.name = n
                })
              setRename(false)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
        </label>
      )}
      {i.note && <p className="hint">{i.note}</p>}
      {ref && (
        <p className="hint">
          <a className="collection-link" href={ref.source} target="_blank" rel="noreferrer">
            Product specs
          </a>{' '}
          · {productSize(ref)}
          {ref.finish && ` · ${ref.finish}`}
          <br />
          {ref.basis}
        </p>
      )}
      <Warnings issues={issues} />
      <section>
        <h3>
          Size <small>{i.proposed ? 'Proposal' : kinds[i.kind]}</small>
        </h3>
        <div className="fields">
          {dim('w', 'Width')}
          {dim('d', 'Depth')}
          {dim('h', 'Height')}
          {dim('y', 'Off floor')}
          {i.arm !== undefined && (
            <ValueField
              name="Swivel radius"
              value={i.arm}
              min={1}
              commit={(v) =>
                mutate((t) => {
                  t.arm = v
                })
              }
            />
          )}
        </div>
        <label className="stacked">
          {['hueGo', 'calla', 'uprightLight'].includes(i.kind) ? 'Light color' : 'Finish'}
          <select
            value={i.finish}
            onChange={(e) => {
              const finish = finishes.find((t) => t === e.target.value)
              if (finish)
                mutate((t) => {
                  t.finish = finish
                })
            }}
          >
            {finishes.map((f) => (
              <option key={f} value={f}>
                {f[0].toUpperCase() + f.slice(1)}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section>
        <h3>Placement</h3>
        {i.kind === 'tree' && i.canopy && (
          <ValueField
            name="Crown diameter (visual)"
            value={i.canopy}
            min={1}
            commit={(v) =>
              mutate((t) => {
                t.canopy = v
              })
            }
          />
        )}
        <label className="stacked">
          Room
          <select
            value={i.room}
            onChange={(e) => {
              const room = doc.rooms.find((x) => x.id === e.target.value)!
              edit((_, l) => {
                const dx = room.w / 2 - i.x,
                  dz = room.d / 2 - i.z
                for (const t of l.items)
                  if (t.id === i.id || (grouped && i.group && t.group === i.group && t.room === i.room)) {
                    t.room = room.id
                    t.x = snap(t.x + dx)
                    t.z = snap(t.z + dz)
                  }
              }, true)
            }}
          >
            {doc.rooms.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        {i.group && (
          <label className="checkbox">
            <input type="checkbox" checked={grouped} onChange={(e) => toggleGroup(e.target.checked)} />
            Move linked pieces together
          </label>
        )}
        <div className="fields">
          <ValueField name="Center from south" value={i.x} min={-20000} commit={(v) => move(v - i.x, 0)} />
          <ValueField name="From west" value={i.z} min={-20000} commit={(v) => move(0, v - i.z)} />
          <ValueField
            name="Rotation (°)"
            kind="rotation"
            min={-360}
            max={360}
            value={i.r}
            commit={(v) => move(0, 0, v - i.r)}
          />
          <div className="row rotate">
            <IconButton title="Rotate left 90 degrees" onClick={() => move(0, 0, -90)}>
              <RotateCcw />
            </IconButton>
            <IconButton title="Rotate right 90 degrees" onClick={() => move(0, 0, 90)}>
              <RotateCw />
            </IconButton>
          </div>
        </div>
      </section>
      <section>
        <h3>Space to room edges</h3>
        <div className="gap-list">
          {Object.entries({ north: edges.right, south: edges.left, west: edges.front, east: edges.rear }).map(
            ([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{inches(value)}</strong>
              </div>
            ),
          )}
        </div>
        <ValueField
          name="Extra space on each side"
          value={i.gap}
          commit={(v) =>
            mutate((t) => {
              t.gap = v
            })
          }
        />
        {!issues.length && (
          <p className="pass-note">
            <Check size={14} />
            No overlaps detected in this room.
          </p>
        )}
        <p className="hint">Advisory only. Verify tight gaps, vents and the delivery route in person.</p>
      </section>
      <Button
        variant="danger"
        onClick={() => {
          edit((_, l) => {
            l.items = l.items.filter((t) => t.id !== i.id)
          }, true)
          pick({ type: 'room', id: r.id })
        }}
      >
        Remove from layout
      </Button>
    </>
  )
}

function DoorControls({ room: r, door: o, edit, doc }: Props & { room: Room; door: Opening }) {
  const wall = r.walls.find((w) => w.openings.includes(o))!
  function mutate(fn: (t: Opening) => void) {
    edit((p) =>
      fn(
        p.rooms
          .find((t) => t.id === r.id)!
          .walls.flatMap((w) => w.openings)
          .find((a) => a.id === o.id)!,
      ),
    )
  }
  const dim = (key: 'w' | 'h' | 'off' | 'sill' | 'recess', name: string) => (
    <CheckedLength
      name={name}
      foot={false}
      doc={doc}
      code={`${o.id}.${key}`}
      value={o[key]}
      tolerance={0.25}
      min={key === 'w' || key === 'h' ? 1 : 0}
      update={edit}
      onValue={(v) =>
        mutate((t) => {
          t[key] = v
          if (key === 'off') t.atEnd = false
          if (key === 'w' && t.atEnd) t.off = Math.max(0, wallLength(r, wall) - v)
        })
      }
    />
  )
  return (
    <>
      <p className="hint">
        {sideNames[wall.side]} wall · Offset from the{' '}
        {wall.side === 'N' || wall.side === 'S' ? 'south' : 'west'} end.{' '}
        {o.kind === 'fireplace'
          ? 'Flush surround; floor tiles are separate.'
          : o.kind === 'niche'
            ? 'Built into the wall above a ledge. Sill height is the top of the ledge.'
            : o.kind === 'slider'
              ? o.slideRight
                ? 'Facing outside, the handle and glass slide right as you approach. Width is the whole frame.'
                : 'The moving panel opens as you approach. Width is the whole frame.'
              : 'Use clear opening dimensions, not the nominal size.'}
      </p>
      <section>
        <div className="fields">
          {dim('w', o.kind === 'slider' ? 'Frame width' : 'Clear width')}
          {dim('h', 'Clear height')}
          {dim('off', 'Start offset')}
          {dim('sill', 'Sill height')}
          {o.kind === 'window' && dim('recess', 'Projection')}
          {isCloset(o) && dim('recess', 'Closet depth')}
          {o.kind === 'niche' && dim('recess', 'Recess depth')}
        </div>
        {isCloset(o) && (
          <p className="hint">
            {o.bay
              ? `Walk-in bay with board shelves. Facing in, it extends ${inches(o.bay.left)} left and ${inches(o.bay.right)} right of the opening. The ceiling slopes under the stairs. Verify these estimates on site.`
              : o.kind === 'storage'
                ? 'Open storage below the stairs. Check headroom and depth on site.'
                : o.kind === 'alcove'
                  ? o.sill > 0
                    ? `Raised storage starts ${inches(o.sill)} above the floor. The recess is not walkable.`
                    : 'Storage behind one door. Not a walk-in closet.'
                  : 'Depth extends behind the wall, not into the room.'}
          </p>
        )}
        {['closet', 'curtained'].includes(o.kind) && (
          <label className="checkbox">
            <input
              type="checkbox"
              checked={!!o.atEnd}
              onChange={(e) => {
                const checked = e.target.checked
                mutate((t) => {
                  t.atEnd = checked
                  if (checked) t.off = Math.max(0, wallLength(r, wall) - t.w)
                })
              }}
            />
            Keep flush with wall end
          </label>
        )}
        {o.kind === 'door' && (
          <>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={o.hingeEnd}
                onChange={() =>
                  mutate((t) => {
                    t.hingeEnd = !t.hingeEnd
                  })
                }
              />
              Hinge at far end
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={o.outward}
                onChange={() =>
                  mutate((t) => {
                    t.outward = !t.outward
                  })
                }
              />
              Swings out of room
            </label>
          </>
        )}
      </section>
      <Warnings issues={roomIssues(r, doc)} />
      {o.kind === 'glass' && (
        <p className="hint">
          The slider is shown closed. Confirm the outdoor level and threshold before using it as a route.
        </p>
      )}
    </>
  )
}

function StairControls({ doc, stair: s, edit, pick }: Props & { stair: Stair }) {
  const [lo, hi] = [s.low, s.high].map((id) => doc.rooms.find((r) => r.id === id)!)
  const rise = hi.y - lo.y
  function mutate(fn: (t: Stair) => void) {
    edit((p) => fn(p.stairs.find((t) => t.id === s.id)!))
  }
  const dim = (key: 'w' | 'run' | 'x' | 'z' | 'rail', name: string, min = 1) => (
    <CheckedLength
      name={name}
      doc={doc}
      code={`${s.id}.${key}`}
      value={s[key]}
      min={min}
      tolerance={0.25}
      foot={false}
      update={edit}
      onValue={(v) =>
        mutate((t) => {
          t[key] = v
        })
      }
    />
  )
  const route = stairPath(s, 0.1),
    issues = []
  if (!inside(lo, route[0]) || !inside(hi, route.at(-1)!))
    issues.push('Check where the stairs meet each floor.')
  if (rise <= 0) issues.push('Upper endpoint must be above the lower endpoint.')
  if (s.rail >= s.w) issues.push('Check rail projection.')
  return (
    <>
      <p className="hint">
        From {lo.name} to {hi.name}.{' '}
        {s.matchPath
          ? 'The steps and landing span the entire path. Changing the width also updates the path.'
          : s.turn
            ? `Climb the steps, then turn ${s.turn} on the level landing to enter the door.`
            : s.door
              ? 'The top landing follows the connecting door.'
              : s.inset !== undefined
                ? 'The first tread extends into the lower room.'
                : 'Count vertical rises including the last one.'}
      </p>
      {(s.finish === 'deck' || s.finish === 'pavers') && (
        <div className="datum">
          <small>Tread finish</small>
          <b>{s.finish === 'pavers' ? 'Gray pavers' : 'Tigerwood composite'}</b>
        </div>
      )}
      <Warnings issues={issues} />
      <section>
        <h3>Flight</h3>
        <div className="fields">
          {s.matchPath ? (
            <CheckedLength
              name="Path width"
              code={`${lo.id}.${horizontal(s) ? 'd' : 'w'}`}
              value={s.w}
              doc={doc}
              update={edit}
              foot={false}
              min={1}
              onValue={(v) =>
                edit((p) =>
                  setRoomDimension(
                    p,
                    p.rooms.find((r) => r.id === lo.id)!,
                    horizontal(s) ? 'd' : 'w',
                    v,
                  ),
                )
              }
            />
          ) : (
            dim('w', 'Width')
          )}
          {s.inset !== undefined ? (
            <CheckedLength
              code={`${s.id}.inset`}
              name="Into room"
              doc={doc}
              update={edit}
              value={s.inset}
              foot={false}
              min={0}
              onValue={(v) =>
                mutate((t) => {
                  t.inset = v
                })
              }
            />
          ) : (
            dim('run', 'Tread run')
          )}
          <ValueField
            name="Riser count"
            value={s.count}
            kind="count"
            min={1}
            max={80}
            commit={(v) =>
              mutate((t) => {
                t.count = v
              })
            }
          />
          {dim('rail', 'Rail intrusion', 0)}
          <ValueField
            name="Total rise"
            value={rise}
            min={1}
            commit={(v) =>
              edit((p) => {
                if (hi.level === 'main' || s.door) p.rooms.find((r) => r.id === lo.id)!.y = hi.y - v
                else p.rooms.find((r) => r.id === hi.id)!.y = lo.y + v
              })
            }
          />
          <div className="datum">
            <small>Per rise</small>
            <b>{inches(rise / s.count)}</b>
          </div>
          {!s.door && !(s.inset !== undefined && horizontal(s)) && dim('x', 'South edge', -20000)}
          {!s.door && !(s.inset !== undefined && !horizontal(s)) && dim('z', 'West edge', -20000)}
        </div>
      </section>
      <section>
        <h3>Route check</h3>
        <p className="hint">
          Clear of rail: {inches(s.w - s.rail)}. Check the narrowest width, turn and headroom manually.
        </p>
        <div className="fields">
          <ValueField
            name="Min headroom"
            value={s.head}
            min={1}
            placeholder="Unknown"
            commit={(v) =>
              mutate((t) => {
                t.head = v
              })
            }
          />
          <ValueField
            name="Landing depth"
            value={s.landing}
            min={1}
            placeholder="Unknown"
            commit={(v) =>
              mutate((t) => {
                t.landing = v
              })
            }
          />
        </div>
      </section>
      {s.door && (
        <button className="line-item" onClick={() => pick({ type: 'opening', id: s.door! })}>
          <DoorOpen />
          Landing door
          <ChevronRight />
        </button>
      )}
      {[lo, hi].map((r) => (
        <button className="line-item" key={r.id} onClick={() => pick({ type: 'room', id: r.id })}>
          {r.name}
          <ArrowRight />
        </button>
      ))}
    </>
  )
}

export function Inspector(props: Props) {
  const { doc, room, selection, layout, pick } = props
  const item = layout.items.find((i) => i.id === selection.id)
  const door = room?.walls.flatMap((w) => w.openings).find((o) => o.id === selection.id)
  const stair = doc.stairs.find((s) => s.id === selection.id)
  const title = item?.name ?? door?.name ?? stair?.name ?? room?.name
  if (!title) return null
  const back = !!(item || door) && room
  return (
    <aside className="inspector" aria-label="Properties">
      <div className="inspector-header">
        {back ? (
          <button className="back-link" onClick={() => pick({ type: 'room', id: back.id })}>
            <ArrowLeft size={14} />
            {back.name}
          </button>
        ) : (
          <span className="eyebrow">{room ? levelNames[room.level] : 'Stair details'}</span>
        )}
        <IconButton title="Close properties" onClick={() => pick(null)}>
          <X />
        </IconButton>
      </div>
      <div className="inspector-scroll" key={selection.id}>
        <h2>{title}</h2>
        {room && selection.type === 'room' && <RoomControls {...props} room={room} />}
        {item && room && <ItemControls {...props} item={item} room={room} />}
        {door && room && <DoorControls {...props} door={door} room={room} />}
        {stair && <StairControls {...props} stair={stair} />}
      </div>
    </aside>
  )
}
