import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import {
  backwards,
  bounds,
  center,
  clamp,
  cornerCuts,
  distance,
  doorArc,
  fenceRuns,
  flightBox,
  gardenPath,
  horizontal,
  itemIssues,
  islandDepth,
  landingDepth,
  openingOutline,
  perimeter,
  retainingEdge,
  roomFrame,
  openStrips,
  roomOutline,
  sliderParts,
  spans,
  stairPath,
  treads,
  storageBay,
  terraceEdge,
  terraceOutline,
  visible,
  wallFaces,
  wallPoint,
} from './geometry.ts'
import {
  feet,
  isCloset,
  monitorCount,
  snap,
  type Item,
  type Point,
  type Project,
  type Room,
  type Scope,
  type Selection,
} from './model.ts'
import type { ViewActions } from './View3D.tsx'

type Props = {
  doc: Project
  items: Item[]
  scope: Scope
  focus?: string
  selection: Selection | null
  labels: boolean
  measuring: boolean
  readOnly?: boolean
  grouped: boolean
  // Drawn with the front of the house at the bottom, instead of north at the top.
  frontDown: boolean
  pick: (s: Selection | null) => void
  dragItem: (i: Item, dx: number, dz: number) => void
  actions: RefObject<ViewActions | null>
}
const pts = (vertices: Point[]) => vertices.map((p) => `${p.x},${p.z}`).join(' ')
type Drag = { start: Point; item?: Item; tapRoom?: string; origin: Point; dx: number; dz: number }
function Symbol({ i }: { i: Item }) {
  const { w, d, kind } = i
  if (kind === 'gravel') {
    const { border, stones } = gardenPath(w, d)
    return (
      <>
        <polygon className="object-face" points={pts(border)} />
        {stones.map((corners, n) => (
          <polygon key={n} points={pts(corners)} />
        ))}
      </>
    )
  }
  if (kind === 'retaining') {
    const line = pts(retainingEdge(w, d))
    return (
      <>
        <polygon className="object-face" points={line} />
        <polyline points={line} strokeWidth={4} strokeLinejoin="round" />
      </>
    )
  }
  if (kind === 'terrace')
    return (
      <>
        <polygon className="object-face" points={pts(terraceOutline(i))} />
        <polyline points={pts(terraceEdge(i))} fill="none" strokeWidth={5} strokeLinejoin="round" />
      </>
    )
  if (kind === 'stringLights')
    return (
      <>
        <rect className="object-face" x={-w / 2} y={-3} width={w} height={6} opacity={0} />
        <path d={`M${-w / 2} 0h${w}`} strokeDasharray="2 10" strokeWidth={2.4} strokeLinecap="round" />
      </>
    )
  if (kind === 'sedan')
    return (
      <>
        <rect className="object-face" x={-w / 2} y={-d / 2} width={w} height={d} rx={w * 0.17} />
        <rect x={-w * 0.41} y={-d * 0.315} width={w * 0.82} height={d * 0.555} rx={w * 0.11} />
        <path
          d={`M${-w * 0.39} ${-d * 0.29}l${w * 0.045} ${d * 0.102}h${w * 0.69}l${w * 0.045} ${-d * 0.102}M${-w * 0.39} ${d * 0.22}l${w * 0.045} ${-d * 0.098}h${w * 0.69}l${w * 0.045} ${d * 0.098}`}
        />
      </>
    )
  if (
    [
      'round',
      'martiniTable',
      'sideTable',
      'uprightLight',
      'hueGo',
      'calla',
      'tree',
      'hibiscus',
      'roseBush',
      'flowers',
      'shrub',
      'boulder',
      'plant',
      'stool',
      'firepit',
      'gasFire',
      'circle',
      'tank',
      'ceiling',
      'lamp',
      'dome',
      'detector',
      'chandelier',
      'officeChair',
      'soji',
      'router',
      'nestAlarm',
      'growLight',
      'poleLamp',
    ].includes(kind)
  )
    return (
      <>
        {i.canopy && <circle r={i.canopy / 2} strokeDasharray="4 4" pointerEvents="none" opacity={0.42} />}
        <ellipse className="object-face" rx={w / 2} ry={d / 2} />
        <ellipse
          rx={w * (kind === 'martiniTable' ? 0.4 : 0.34)}
          ry={d * (kind === 'martiniTable' ? 0.4 : 0.34)}
        />
      </>
    )
  return (
    <>
      <rect className="object-face" x={-w / 2} y={-d / 2} width={w} height={d} rx={Math.min(w, d) * 0.085} />
      {kind === 'heatPump' && (
        <>
          <circle r={Math.min(w, d) * 0.4} />
          <circle r={Math.min(w, d) * 0.08} />
        </>
      )}
      {kind === 'shagreenTable' && (
        <rect x={-w * 0.46} y={-d * 0.46} width={w * 0.92} height={d * 0.92} rx={0.5} />
      )}
      {kind === 'mirror' && <path d={`M${-w * 0.45} ${d * 0.28}h${w * 0.9}`} strokeWidth={1.7} />}
      {kind === 'cart' && (
        <>
          <rect x={-0.41 * w} y={-0.36 * d} width={0.82 * w} height={0.76 * d} rx={2} />
          <path d={`M${-0.28 * w} ${-0.443 * d}h${0.56 * w}`} strokeWidth={2} />
        </>
      )}
      {(kind === 'grill' || kind === 'spirit') && (
        <>
          <rect x={-w * 0.27} y={-d * 0.43} width={w * 0.54} height={d * 0.68} rx={1.4} />
          {[-0.18, 0, 0.18].map((x) => (
            <circle key={x} cx={x * w} cy={d * 0.381} r={1.8} />
          ))}
        </>
      )}
      {kind === 'ramp' &&
        [-0.33, -0.11, 0.11, 0.33].map((z) => <path key={z} d={`M${-w / 2} ${z * d}h${w}`} />)}
      {['sofa', 'armless', 'chair', 'seat', 'adirondack'].includes(kind) && (
        <>
          <rect x={-w * 0.41} y={-d * 0.33} width={w * 0.82} height={d * 0.75} rx={3} />
          {kind === 'sofa' && <path d={`M 0 ${-d * 0.33} v ${d * 0.75}`} />}
        </>
      )}
      {['bed', 'mattress'].includes(kind) && (
        <>
          {[-0.417, 0.04].map((x) => (
            <rect key={x} x={x * w} y={-d * 0.43} width={w * 0.38} height={d * 0.21} rx={3} />
          ))}
          <path d={`M ${-w / 2} ${-d * 0.144}h${w}`} />
        </>
      )}
      {kind === 'table' &&
        (i.finish === 'teak' ? (
          <>
            <rect x={3.6 - w / 2} y={3.6 - d / 2} width={w - 7.2} height={d - 7.2} />
            {[-0.32, -0.21, -0.1, 0.1, 0.21, 0.32].map((x) => (
              <path key={x} d={`M${x * w} ${3.6 - d / 2}v${d - 7.2}`} />
            ))}
            <circle r={1.3} />
          </>
        ) : (
          <ellipse rx={w * 0.15} ry={w * 0.15} />
        ))}
      {kind === 'dogBed' && (
        <rect x={-w * 0.34} y={-d * 0.32} width={w * 0.68} height={d * 0.68} rx={Math.min(w, d) * 0.15} />
      )}
      {kind === 'treadmill' && (
        <>
          <rect x={-w * 0.36} y={-d * 0.47} width={w * 0.72} height={d * 0.77} rx={1} />
          <rect x={-w * 0.46} y={d * 0.27} width={w * 0.92} height={d * 0.17} rx={1.5} />
          <path d="M0 -8V8m-4 -4l4 4 4 -4" />
        </>
      )}
      {kind === 'printer' && <rect x={-w * 0.36} y={-d * 0.35} width={w * 0.72} height={d * 0.5} rx={1} />}
      {kind === 'tv' && i.arm && <path d={`M0 0V${-i.arm}m-3 0h6`} strokeWidth={2} />}
      {(kind === 'headboard' || kind === 'bedBench') &&
        Array.from({ length: 7 }, (_, n) => (
          <path key={n} d={`M${w * ((n + 1) / 8 - 0.5)} ${-d * 0.43}v${d * 0.86}`} />
        ))}
      {(kind === 'shower' || kind === 'rainShower') && (
        <>
          <rect x={-w * 0.445} y={-d * 0.39} width={w * 0.89} height={d * 0.78} rx={d * 0.22} />
          <circle cx={-w * 0.32} r={1.6} />
          <path d={`M${-w / 2} ${-d * 0.45}h${w}`} strokeWidth={2} />
        </>
      )}
      {kind === 'vanity' && (
        <>
          <rect x={-w * 0.26} y={-d * 0.25} width={w * 0.52} height={d * 0.57} rx={2} />
          <path d={`M${-w * 0.42} ${-d * 0.44}h${w * 0.84}M0 ${-d * 0.44}v${d * 0.23}`} strokeWidth={2} />
        </>
      )}
      {kind === 'toilet' && (
        <>
          <ellipse cy={d * 0.1} rx={w * 0.39} ry={d * 0.33} />
          <path d={`M${-w / 2} ${-d * 0.25}h${w}`} />
        </>
      )}
      {kind === 'wallShelf' && <path d={`M${-w / 2} ${d / 2}h${w}`} strokeWidth={2} />}
      {kind === 'plantShelf' &&
        [-0.26, 0, 0.26].map((t) => <path key={t} d={`M${-w * 0.47} ${t * d}h${w * 0.94}`} />)}
      {(kind === 'robotDock' || kind === 'compactDock') && (
        <>
          <path d={`M${-w * 0.5} ${d * 0.15}h${w}`} />
          <circle r={w * 0.45} cy={d * 0.12} />
        </>
      )}
      {kind === 'litterBox' && (
        <>
          <ellipse rx={w * 0.464} ry={d * 0.352} cy={-d * 0.089} />
          <path d={`M${-w * 0.3} ${d * 0.34}h${w * 0.6}M-3 ${d * 0.34}l3 3 3 -3`} />
        </>
      )}
      {kind === 'rug' && <rect x={-w * 0.465} y={-d * 0.465} width={w * 0.93} height={d * 0.93} rx={1} />}
      {kind === 'island' && (
        <>
          <path d={`M${-w * 0.48} ${d * 0.46 - islandDepth(d)}h${w * 0.96}`} strokeDasharray="2 2" />
          <path d={`M${-w * 0.47} ${d * 0.4}h${w * 0.94}`} />
        </>
      )}
      {['acoustic', 'cutaway', 'twelve', 'electric', 'semiHollow', 'bouzouki', 'banjo'].includes(kind) && (
        <ellipse rx={w * 0.46} ry={d * 0.4} />
      )}
      {kind === 'guitarStand' && (
        <>
          <circle r={1} />
          <path d={`M0 0V${d * 0.46}M0 0L${-w * 0.42} ${-d * 0.24}M0 0L${w * 0.42} ${-d * 0.24}`} />
        </>
      )}
      {kind === 'sink' && <rect x={-w * 0.13} y={-d * 0.35} width={w * 0.46} height={d * 0.7} rx={2} />}
      {['dryer', 'washer', 'dishwasher', 'oven', 'microwave'].includes(kind) && (
        <path d={`M${-w * 0.46} ${d * 0.37}h${w * 0.92}`} />
      )}
      {kind === 'induction' &&
        [-1, 1].map((side) => (
          <circle
            key={side}
            cx={side * w * 0.235}
            cy={-d * 0.068}
            r={Math.min(w * 0.195, d * 0.33) * (side > 0 ? 0.85 : 1)}
          />
        ))}
      {kind === 'towelBar' && (
        <path d={`M${-w * 0.46} 0h${w * 0.92} M${-w * 0.245} 0v${d * 0.45}h${w * 0.49}v${-d * 0.45}`} />
      )}
      {kind === 'drawerDesk' && (
        <>
          {[-1, 1].map((side) => (
            <rect
              key={side}
              x={w * (side * 0.374 - 0.114)}
              y={-d * 0.46}
              width={w * 0.228}
              height={d * 0.92}
              strokeDasharray="2 2"
            />
          ))}
          <rect x={-w * 0.15} y={d * 0.11} width={w * 0.25} height={d * 0.21} />
        </>
      )}
      {(kind === 'raptor' || kind === 'monitor') && (
        <path
          d={`M${-w * 0.49} 0h${w * 0.98}M${-w * 0.25} ${-d * 0.46}h${w * 0.5}v${d * 0.91}h${-w * 0.5}Z`}
        />
      )}
      {kind === 'satellite' && (
        <>
          <circle r={w * 0.43} />
          <path d={`M${-w * 0.38} ${d * 0.36}h${w * 0.76}`} />
        </>
      )}
      {kind === 'recordRack' &&
        Array.from({ length: 13 }, (_, n) => (
          <path key={n} d={`M${w * (n - 6) * 0.063} ${-d * 0.4}v${d * 0.8}`} />
        ))}
      {kind === 'desk' && (
        <path
          d={
            (monitorCount(i) === 2
              ? `M${-w * 0.41} ${-d * 0.13}L${-w * 0.018} ${-d * 0.235}M${w * 0.018} ${-d * 0.235}L${w * 0.41} ${-d * 0.13}`
              : `M${-w * 0.4} ${-d * 0.13}L${-w * 0.16} ${-d * 0.29}H${w * 0.16}L${w * 0.4} ${-d * 0.13}`) +
            `M${-w * 0.15} ${d * 0.24}h${w * 0.3}`
          }
        />
      )}
      {kind === 'overhead' && <path d={`M${-w / 2} ${-d / 2}l${w} ${d}M${w / 2} ${-d / 2}l${-w} ${d}`} />}
    </>
  )
}

export function Plan({
  doc,
  items,
  scope,
  focus,
  selection,
  labels,
  measuring,
  readOnly = false,
  grouped,
  frontDown,
  pick,
  dragItem,
  actions,
}: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const drawing = useRef<SVGGElement>(null)
  const visiblePlan = visible(doc, scope)
  const spaces = visiblePlan.rooms.filter((r) => !focus || r.id === focus)
  const stairs = visiblePlan.stairs.filter((s) => !focus || s.low === focus || s.high === focus)
  const b =
    focus && spaces.length ? bounds([...spaces.map(roomFrame), ...stairs.map(flightBox)]) : visiblePlan.box
  const [zoom, setZoom] = useState(1),
    [pan, setPan] = useState<Point>({ x: 0, z: 0 })
  const [size, setSize] = useState({ width: 900, height: 700 })
  const [drag, setDrag] = useState<Drag>()
  const pointers = useRef(new Map<number, Point>())
  const pinch = useRef<
    { span: number; zoom: number; origin: Point; anchor: Point; scale: number } | undefined
  >(undefined)
  const [measure, setMeasure] = useState<Point[]>([])
  const [hover, setHover] = useState<Point>()
  useLayoutEffect(() => {
    const el = svg.current!
    const observer = new ResizeObserver(() =>
      setSize({ width: Math.max(1, el.clientWidth), height: Math.max(1, el.clientHeight) }),
    )
    observer.observe(el)
    function wheel(e: WheelEvent) {
      e.preventDefault()
      setZoom((z) => clamp(z * Math.exp(-e.deltaY * 0.0012), 0.45, 8))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    actions.current = {
      reset() {
        setPan({ x: 0, z: 0 })
        setZoom(1)
        setMeasure([])
      },
      zoom(f) {
        setZoom((z) => clamp(z * f, 0.45, 8))
      },
    }
    return () => {
      observer.disconnect()
      el.removeEventListener('wheel', wheel)
      actions.current = null
    }
  }, [actions])
  useLayoutEffect(() => {
    setMeasure([])
    setHover(undefined)
  }, [measuring])
  // The stored survey runs south to north along x, and west to east along z. North up turns that a quarter to the
  // left. Front down turns it half around, so the house lies ahead as it does from the front door.
  const turn = frontDown ? 180 : -90
  const toScreen = (p: Point) => (frontDown ? { x: -p.x, z: -p.z } : { x: p.z, z: -p.x })
  const toGround = (p: Point) => (frontDown ? { x: -p.x, z: -p.z } : { x: -p.z, z: p.x })
  const [wide, tall] = frontDown ? [b.w, b.d] : [b.d, b.w]
  const s = Math.max(wide / (size.width * 0.79), tall / (size.height * 0.79)) / zoom
  const middle = toScreen({ x: center(b).x + pan.x, z: center(b).z + pan.z })
  const box = { x: middle.x - (s * size.width) / 2, z: middle.z - (s * size.height) / 2 }
  // `pan` is kept in the directions of the survey, so turning the plan leaves the same spot in the middle.
  const slide = (origin: Point, x: number, z: number) => {
    const by = toGround({ x, z })
    setPan({ x: origin.x + by.x, z: origin.z + by.z })
  }
  const coord = (e: PointerEvent) => {
    const el = svg.current!,
      point = el.createSVGPoint()
    point.x = e.clientX
    point.y = e.clientY
    const pos = point.matrixTransform(drawing.current!.getScreenCTM()!.inverse())
    return { x: snap(pos.x), z: snap(pos.y) }
  }
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (readOnly && !measuring) {
      const active = pointers.current
      active.set(e.pointerId, { x: e.clientX, z: e.clientY })
      e.currentTarget.setPointerCapture(e.pointerId)
      if (active.size === 1) {
        const tapRoom =
          e.target instanceof Element
            ? e.target.closest<SVGGElement>('[data-kind="room"]')?.dataset.pick
            : undefined
        setDrag({ start: { x: e.clientX, z: e.clientY }, origin: pan, tapRoom, dx: 0, dz: 0 })
      } else if (active.size === 2) {
        const [a, b] = active.values()
        const rect = e.currentTarget.getBoundingClientRect()
        pinch.current = {
          span: Math.max(1, distance(a, b)),
          zoom,
          origin: pan,
          scale: s,
          anchor: {
            x: (a.x + b.x - rect.width) / 2 - rect.left,
            z: (a.z + b.z - rect.height) / 2 - rect.top,
          },
        }
        setDrag(undefined)
      }
      return
    }
    const point = coord(e)
    if (measuring) {
      const all = spaces.flatMap((r) => [
        ...roomOutline(r),
        ...r.walls.flatMap((w) => w.openings.flatMap((o) => openingOutline(r, w, o))),
        ...items
          .filter((i) => i.room === r.id)
          .flatMap((i) => perimeter(i).map((p) => ({ x: r.x + p.x, z: r.z + p.z }))),
      ])
      const closest = all
        .filter((p) => distance(point, p) < 6 * s)
        .sort((a, b) => distance(point, a) - distance(point, b))[0]
      setMeasure((prev) => [...(prev.length === 1 ? prev : []), closest ?? point])
      setHover(undefined)
      return
    }
    const target = e.target instanceof Element ? e.target.closest<SVGElement>('[data-pick]') : null
    const item = items.find((i) => i.id === target?.dataset.pick)
    if (!target || e.button === 1 || e.shiftKey) {
      svg.current!.setPointerCapture(e.pointerId)
      setDrag({ start: { x: e.clientX, z: e.clientY }, origin: pan, dx: 0, dz: 0 })
      if (!target && e.button === 0) pick(null)
    } else if (item) {
      svg.current!.setPointerCapture(e.pointerId)
      setDrag({ start: point, item, origin: pan, dx: 0, dz: 0 })
    } else {
      const type = target.dataset.kind
      if (type === 'room' || type === 'opening' || type === 'stair') pick({ type, id: target.dataset.pick! })
    }
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (readOnly && pointers.current.has(e.pointerId)) {
      pointers.current.set(e.pointerId, { x: e.clientX, z: e.clientY })
      const initial = pinch.current
      if (initial && pointers.current.size === 2) {
        const [a, b] = pointers.current.values()
        const rect = e.currentTarget.getBoundingClientRect()
        const next = clamp((initial.zoom * distance(a, b)) / initial.span, 0.45, 8)
        const scale = (initial.scale * initial.zoom) / next
        setZoom(next)
        slide(
          initial.origin,
          initial.anchor.x * initial.scale - ((a.x + b.x - rect.width) / 2 - rect.left) * scale,
          initial.anchor.z * initial.scale - ((a.z + b.z - rect.height) / 2 - rect.top) * scale,
        )
        return
      }
    }
    if (measuring) {
      if (measure.length === 1) setHover(coord(e))
      return
    }
    if (!drag) return
    if (!drag.item) {
      slide(drag.origin, (drag.start.x - e.clientX) * s, (drag.start.z - e.clientY) * s)
      return
    }
    const p = coord(e),
      round = e.altKey ? snap : Math.round
    setDrag({ ...drag, dx: round(p.x - drag.start.x), dz: round(p.z - drag.start.z) })
  }
  function up(e: PointerEvent<SVGSVGElement>) {
    if (readOnly) {
      pointers.current.delete(e.pointerId)
      pinch.current = undefined
      const [remaining] = pointers.current.values()
      if (
        e.type === 'pointerup' &&
        !remaining &&
        drag?.tapRoom &&
        Math.hypot(drag.start.x - e.clientX, drag.start.z - e.clientY) < 5
      )
        pick({ type: 'room', id: drag.tapRoom })
      setDrag(remaining ? { start: remaining, origin: pan, dx: 0, dz: 0 } : undefined)
      return
    }
    if (drag?.item) {
      if (drag.dx || drag.dz) dragItem(drag.item, drag.dx, drag.dz)
      pick({ type: 'item', id: drag.item.id })
    }
    setDrag(undefined)
  }
  function dimension(a: Point, b: Point, caption: string, below = false): ReactNode {
    const length = distance(a, b)
    const angle = (Math.atan2(b.z - a.z, b.x - a.x) * 180) / Math.PI
    // Measured from the other end when its text would stand on its head.
    if (Math.abs(((angle + turn + 540) % 360) - 180) > 90.01) return dimension(b, a, caption, !below)
    return (
      <g className="dimension" transform={`translate(${a.x} ${a.z}) rotate(${angle})`}>
        <path d={`M0 ${-4 * s}v${8 * s} M0 0H${length} M${length} ${-4 * s}v${8 * s}`} />
        <text x={length / 2} y={(below ? 13 : -4) * s} fontSize={11.5 * s}>
          {caption}
        </text>
      </g>
    )
  }
  // How far to turn a room's name so it fits: level, or else on its side in a narrow room.
  const nameTurn = (r: Room) => {
    const [across, down] = frontDown ? [r.w, r.d] : [r.d, r.w]
    const long = Math.max(60, r.name.length * 6.5) * s,
      high = 32 * s
    return across > long && down > high ? 0 : down > long && across > high ? -90 : undefined
  }
  const a = measure[0],
    to = measure[1] ?? hover
  const moving = (i: Item) =>
    !!drag?.item &&
    (i.id === drag.item.id ||
      (grouped && !!i.group && i.group === drag.item.group && i.room === drag.item.room))
  const posed = drag?.item
    ? items.map((i) => (moving(i) ? { ...i, x: i.x + drag.dx, z: i.z + drag.dz } : i))
    : items
  return (
    <svg
      className={`plan ${measuring ? 'ruler' : ''}`}
      ref={svg}
      role="application"
      aria-label={`Floor plan, ${frontDown ? 'front of the house at the bottom' : 'north up, street on the left'}`}
      viewBox={`${box.x} ${box.z} ${size.width * s} ${size.height * s}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={(e) => (readOnly ? up(e) : setDrag(undefined))}
    >
      <defs>
        <pattern id="foot-grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 12V0H12" />
        </pattern>
      </defs>
      <rect x={box.x} y={box.z} width={size.width * s} height={size.height * s} fill="url(#foot-grid)" />
      <g ref={drawing} transform={`rotate(${turn})`}>
        {spaces.map((r) => (
          <g
            key={r.id}
            data-pick={r.id}
            data-kind="room"
            data-floor={r.floor}
            className={`plan-space ${selection?.id === r.id ? 'selected' : ''}`}
          >
            {/* No floor is drawn outside a wall that stands in from the edge of its room. */}
            {openStrips(r).length > 0 && (
              <clipPath id={`inside-${r.id}`}>
                <path
                  clipRule="evenodd"
                  d={[
                    roomOutline(r),
                    ...openStrips(r).map(({ x, z, w, d }) => [
                      { x, z },
                      { x: x + w, z },
                      { x: x + w, z: z + d },
                      { x, z: z + d },
                    ]),
                  ]
                    .map((loop) => `M${pts(loop)}Z`)
                    .join('')}
                />
              </clipPath>
            )}
            <polygon
              points={pts(roomOutline(r))}
              clipPath={openStrips(r).length ? `url(#inside-${r.id})` : undefined}
            />
            {r.ground && (
              <g className="ground" transform={`translate(${r.x} ${r.z})`}>
                {[
                  ...r.ground.beds.map((edge) => ({ edge, floor: 'mulch' })),
                  ...r.ground.levels.filter((l) => l.floor !== 'grass'),
                ].map(({ edge, floor }, n) => (
                  <polygon key={n} points={edge.join(' ')} data-floor={floor} />
                ))}
                {r.ground.walls.map(({ line, depth }, n) => (
                  <polyline
                    key={n}
                    points={line.map(([x, z]) => `${x},${z}`).join(' ')}
                    strokeWidth={depth}
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            )}
            {cornerCuts(r).map(
              (c) =>
                c.rail && (
                  <path key={c.corner} d={`M${c.a.x} ${c.a.z}L${c.b.x} ${c.b.z}`} className="wall aluminum" />
                ),
            )}
            {(focus ? wallFaces(doc, r, spaces) : r.walls).map((w, n) => (
              <g key={n}>
                {w.fence &&
                  fenceRuns(r, w)
                    .filter(
                      ({ from, to }) =>
                        !w.openings.some((o) => o.off < to[0] - 1 && o.off + o.w > from[0] + 1),
                    )
                    .map(({ a, b, from }) => (
                      <path key={from[0]} d={`M${a.x} ${a.z} L${b.x} ${b.z}`} className="wall fence" />
                    ))}
                {(w.fence ? [] : spans(r, w))
                  .filter((p) => p.under === 0 && p.top > (w.h ?? r.h) - 0.01)
                  .map((p) => {
                    const a = wallPoint(r, w, p.from),
                      b = wallPoint(r, w, p.to)
                    return (
                      <path key={p.from} d={`M${a.x} ${a.z} L${b.x} ${b.z}`} className={`wall ${w.style}`} />
                    )
                  })}
                {w.openings.map((o) => {
                  const corners = openingOutline(r, w, o)
                  const [a, c, d, b] = corners
                  const bay = storageBay(r, w, o)
                  const [front, , back] = bay?.outline ?? corners
                  const arc = doorArc(r, w, o)
                  const slider = o.kind === 'slider' ? sliderParts(w, o) : undefined
                  return (
                    <g
                      key={o.id}
                      data-kind="opening"
                      data-pick={o.id}
                      className={`plan-opening ${selection?.id === o.id ? 'chosen' : ''}`}
                    >
                      <title>{o.name}</title>
                      {o.recess > 0 &&
                        (isCloset(o) || o.kind === 'niche' ? (
                          <polygon
                            className="recess"
                            points={pts(bay?.outline ?? corners)}
                            strokeWidth={1.5}
                          />
                        ) : (
                          <polyline points={pts(corners)} strokeWidth={2} />
                        ))}
                      {bay && <polyline points={pts(bay.aisle)} strokeWidth={1.2} />}
                      {isCloset(o) && o.recess > 12 * s && (bay ? bay.to - bay.from : o.w) > 32 * s && (
                        <text
                          className="recess-label"
                          fontSize={10 * s}
                          transform={`translate(${(front.x + back.x) / 2} ${(front.z + back.z) / 2}) rotate(${c.x === d.x ? 90 : frontDown ? 180 : 0})`}
                        >
                          {o.kind === 'alcove' ? 'Alcove' : o.kind === 'storage' ? 'Storage' : 'Closet'}
                        </text>
                      )}
                      {slider && (
                        <g
                          className="slider-arrow"
                          transform={`translate(${a.x} ${a.z}) ${a.x === b.x ? 'matrix(0 1 1 0 0 0)' : ''}`}
                        >
                          <path d={`M${slider.fixed - o.off} 0h${slider.half}`} strokeWidth={3} />
                          <path d={`M${slider.moving - o.off} -3h${slider.half}`} strokeWidth={1.5} />
                          <circle cx={slider.handle - o.off} cy={-3} r={1.7} />
                          <path
                            transform={`translate(${o.w / 2} -8) scale(${Math.sign(slider.travel)} 1)`}
                            d="M-10 0H10l-4 -3m4 3l-4 3"
                            strokeWidth={1.5}
                          />
                        </g>
                      )}
                      {isCloset(o) && o.kind !== 'alcove' && o.kind !== 'storage' && (
                        <polyline
                          points={pts([
                            wallPoint(r, w, o.off, -2.5),
                            wallPoint(r, w, o.off + o.w * 0.52, -2.5),
                          ])}
                          strokeDasharray={o.kind === 'curtained' ? '1 1' : undefined}
                          strokeWidth={1.5}
                        />
                      )}
                      {o.kind === 'fireplace' && (
                        <polyline
                          points={pts([a, wallPoint(r, w, o.off, -3), wallPoint(r, w, o.off + o.w, -3), b])}
                          strokeWidth={1.5}
                        />
                      )}
                      <path className="hit" d={`M${a.x} ${a.z}L${b.x} ${b.z}`} />
                      {o.kind === 'door' ? (
                        <>
                          <polyline points={pts(arc.slice(1))} strokeDasharray="2 2" />
                          <polyline points={pts([arc[0], arc.at(-1)!])} strokeWidth={2} />
                        </>
                      ) : (
                        !slider &&
                        o.kind !== 'storage' && <path d={`M${a.x} ${a.z}L${b.x} ${b.z}`} strokeWidth={3} />
                      )}
                    </g>
                  )
                })}
              </g>
            ))}
            {posed
              .filter((i) => i.room === r.id)
              .map((i) => {
                const chosen = i.id === selection?.id || moving(i)
                return (
                  <g
                    key={i.id}
                    data-pick={i.id}
                    className={`plan-piece ${i.kind} ${chosen ? 'chosen' : ''} ${chosen && itemIssues(i, r, posed, stairs, doc.rooms).length ? 'clash' : ''}`}
                    transform={`translate(${r.x + i.x} ${r.z + i.z}) rotate(${i.r})`}
                  >
                    <title>{i.name}</title>
                    {chosen && i.gap > 0 && (
                      <rect
                        className="gap"
                        x={-i.w / 2 - i.gap}
                        y={-i.d / 2 - i.gap}
                        width={i.w + 2 * i.gap}
                        height={i.d + 2 * i.gap}
                      />
                    )}
                    <Symbol i={i} />
                  </g>
                )
              })}
            {labels && !focus && nameTurn(r) !== undefined && (
              <text
                className="map-text"
                transform={`translate(${center(r).x} ${center(r).z}) rotate(${nameTurn(r)! - turn})`}
                fontSize={12 * s}
              >
                {r.name}
              </text>
            )}
            {(focus || r.id === selection?.id) && (
              <>
                {dimension(
                  { x: r.x, z: (focus ? b.z : r.z) - 11 * s },
                  { x: r.x + r.w, z: (focus ? b.z : r.z) - 11 * s },
                  feet(r.w),
                )}
                {dimension(
                  { x: (focus ? b.x : r.x) - 11 * s, z: r.z },
                  { x: (focus ? b.x : r.x) - 11 * s, z: r.z + r.d },
                  feet(r.d),
                  true,
                )}
                {r.spans.map((t) => {
                  const wall = { side: t.side, from: 0, style: 'solid' as const, openings: [] }
                  return (
                    <g key={t.name}>
                      {dimension(
                        wallPoint(r, wall, t.off, 8 * s),
                        wallPoint(r, wall, t.off + t.len, 8 * s),
                        feet(t.len),
                        t.side === 'E' || t.side === 'N',
                      )}
                    </g>
                  )
                })}
              </>
            )}
          </g>
        ))}
        {stairs.map((st) => {
          const rect = flightBox(st)
          const landing = landingDepth(st)
          const first = backwards(st) ? landing : 0
          const route = stairPath(st, -4).map((pt) => ({ x: pt.x - rect.x, z: pt.z - rect.z }))
          const tip = route.at(-1)!,
            prior = route.at(-2)!
          return (
            <g
              key={st.id}
              data-kind="stair"
              data-pick={st.id}
              className={`flight ${selection?.id === st.id ? 'chosen' : ''}`}
              transform={`translate(${rect.x} ${rect.z})`}
            >
              <rect width={rect.w} height={rect.d} />
              {st.finish === 'deck' &&
                st.guard === 'both' &&
                [st.rail / 2, st.w - st.rail / 2].map((at) => (
                  <path
                    key={at}
                    strokeWidth={2.3}
                    d={horizontal(st) ? `M0 ${at}h${rect.w}` : `M${at} 0v${rect.d}`}
                  />
                ))}
              {st.splitWith && <path strokeWidth={3} d={`M0 ${rect.d}h${rect.w}`} />}
              {st.finish === 'pavers' &&
                Array.from({ length: Math.max(0, Math.round(st.w / 24) - 1) }, (_, j) => {
                  const seam = (st.w * (j + 1)) / Math.round(st.w / 24)
                  return (
                    <path
                      key={'joint-' + j}
                      d={horizontal(st) ? `M0 ${seam}h${rect.w}` : `M${seam} 0v${rect.d}`}
                      strokeDasharray="2 2"
                    />
                  )
                })}
              {Array.from({ length: treads(st) - 1 + (landing ? 1 : 0) }, (_, j) => {
                const pos = first + (st.run * (j + (landing && backwards(st) ? 0 : 1))) / treads(st)
                return <path key={j} d={horizontal(st) ? `M${pos} 0v${rect.d}` : `M0 ${pos}h${rect.w}`} />
              })}
              {st.turn ? (
                <>
                  <polyline className="stair-dir" points={pts(route)} />
                  <path
                    className="stair-dir"
                    transform={`translate(${tip.x} ${tip.z}) rotate(${(Math.atan2(tip.z - prior.z, tip.x - prior.x) * 180) / Math.PI})`}
                    d="M-5 -4L0 0L-5 4"
                  />
                </>
              ) : (
                <path
                  className="stair-dir"
                  transform={`translate(${rect.w / 2} ${rect.d / 2}) rotate(${{ E: 0, S: 90, W: 180, N: 270 }[st.up]})`}
                  d="M-10 0h20l-5 -4m5 4l-5 4"
                />
              )}
            </g>
          )
        })}
        {measuring && a && (
          <g className="tape">
            <circle cx={a.x} cy={a.z} r={3.5 * s} />
            {to && (
              <>
                <circle cx={to.x} cy={to.z} r={3.5 * s} />
                <line x1={a.x} y1={a.z} x2={to.x} y2={to.z} />
                <text
                  transform={`translate(${(a.x + to.x) / 2} ${(a.z + to.z) / 2}) rotate(${-turn})`}
                  y={-9 * s}
                  fontSize={15 * s}
                >
                  {feet(distance(a, to))}
                </text>
              </>
            )}
          </g>
        )}
      </g>
      <g
        className="north"
        transform={`translate(${box.x + (size.width - 32) * s} ${box.z + 28 * s}) scale(${s})`}
      >
        <text
          textAnchor="middle"
          x={frontDown ? -20 : 0}
          y={frontDown ? 16 : -4}
          fontSize="12"
          fontWeight="600"
        >
          N
        </text>
        <path transform={frontDown ? 'rotate(-90 0 12)' : undefined} d="M0 1l7 21-7-5-7 5Z" />
      </g>
      <g className="scale" transform={`translate(${box.x + 24 * s} ${box.z + (size.height - 22) * s})`}>
        <path d={`M0 ${-5 * s}v${5 * s}h${s > 1.2 ? 120 : 48}v${-5 * s}`} />
        <text x={0} y={-11 * s} fontSize={10 * s}>
          {s > 1.2 ? '10 ft' : '4 ft'}
        </text>
      </g>
    </svg>
  )
}
