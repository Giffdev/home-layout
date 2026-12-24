import { useLayoutEffect, useRef, type RefObject } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { center, clamp, floorHeight, inside, navigation, rad, visible, walkStart } from './geometry.ts'
import { makeWorld } from './scene.ts'
import { contactShadows } from './contactShadows.ts'
import type { Item, Project, Scope, Selection } from './model.ts'

export type ViewActions = { zoom: (factor: number) => void; reset: () => void }
type Props = {
  doc: Project
  items: Item[]
  scope: Scope
  walk: boolean
  focus?: string
  start: string
  actions: RefObject<ViewActions | null>
  labels: boolean
  selected: Selection | null
  pick: (s: Selection | null) => void
  travel: (id: string) => void
  fail: (message: string) => void
}

export function View3D(props: Props) {
  const { doc, items, walk, start, actions, labels, selected } = props
  const scope = walk ? 'all' : props.scope
  const focus = walk ? undefined : props.focus
  const orbitStart = walk ? undefined : start
  const mount = useRef<HTMLDivElement>(null)
  const movementPad = useRef<HTMLDivElement>(null)
  const latest = useRef(props),
    renderer = useRef<T.WebGLRenderer | null>(null)
  const update = useRef<() => void>(() => {})
  const pose = useRef<{ key: string; position: T.Vector3; target: T.Vector3; zoom: number } | null>(null)
  latest.current = props
  useLayoutEffect(() => {
    const host = mount.current!
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true })
    if (!gl) {
      latest.current.fail(
        '3D needs WebGL 2. Use a recent Safari, Edge or Chrome with hardware acceleration, or continue in Plan.',
      )
      return
    }
    const engine = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true })
    engine.setClearColor(0, 0)
    engine.shadowMap.enabled = true
    engine.shadowMap.type = T.PCFSoftShadowMap
    engine.outputColorSpace = T.SRGBColorSpace
    engine.toneMapping = T.ACESFilmicToneMapping
    engine.toneMappingExposure = 1.12
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', 'Interactive 3D model')
    host.prepend(canvas)
    renderer.current = engine
    return () => {
      engine.dispose()
      canvas.remove()
      renderer.current = null
    }
  }, [])
  useLayoutEffect(() => {
    const engine = renderer.current
    if (!engine) return
    const canvas = engine.domElement,
      host = mount.current!
    // Tablets and phones draw a lighter version. A computer can report touch points too, so go by its main pointer.
    const touch = matchMedia('(pointer: coarse)').matches
    const ratio = Math.min(window.devicePixelRatio, touch ? (walk ? 1 : 1.25) : 1.6)
    if (engine.getPixelRatio() !== ratio) engine.setPixelRatio(ratio)
    const world = makeWorld(doc, items, scope, walk, focus, request, latest.current.fail, touch && walk, walk)
    // Stored room light is balanced for a gentler curve that keeps paint colours true.
    engine.toneMapping = world.baked ? T.NeutralToneMapping : T.ACESFilmicToneMapping
    engine.toneMappingExposure = world.baked ? 1.18 : 1.12
    const { framing: b } = world,
      c = center(b)
    const origin = new T.Vector3(c.x, (world.top + world.bottom) / 2, c.z)
    const shapeKey = [scope, focus, walk, orbitStart].join('.')
    const ortho = new T.OrthographicCamera(-500, 500, 500, -500, 0.1, 6500)
    const eyes = new T.PerspectiveCamera(72, 1, 0.42, 5000)
    const shading = walk ? contactShadows(engine, eyes, touch, items, world.objects, world.baked) : undefined
    const camera = walk ? eyes : ortho
    const controls = walk ? undefined : new OrbitControls(ortho, canvas)
    const fromLeft =
      !!focus &&
      world.rooms.some(
        (r) => r.floor === 'media' || r.walls.some((w) => w.openings.some((o) => o.kind === 'closet')),
      )
    const garage =
      !!focus && world.rooms.some((r) => r.walls.some((w) => w.openings.some((o) => o.kind === 'garage')))
    const bedroom = !!focus && items.some((i) => i.room === focus && i.kind === 'mattress')
    const up = (
      scope === 'front'
        ? new T.Vector3(0.24, 0.92, -1.3)
        : scope === 'yard' || scope === 'all'
          ? new T.Vector3(-0.24, 1.84, -1)
          : garage
            ? new T.Vector3(-0.74, 1.75, -0.6)
            : bedroom
              ? new T.Vector3(-0.5, 1.38, -1)
              : fromLeft
                ? new T.Vector3(-0.88, 1.24, 0.61)
                : scope === 'main'
                  ? new T.Vector3(-0.58, 1.57, 0.82)
                  : new T.Vector3(0.31, 1.32, 0.89)
    ).normalize()
    const span = Math.max(b.w, b.d)
    const right = new T.Vector3(up.z, 0, -up.x).normalize()
    const screenUp = new T.Vector3().crossVectors(up, right)
    const projectedSpan = (axis: T.Vector3) =>
      Math.abs(axis.x) * b.w + Math.abs(axis.y) * (world.top - world.bottom) + Math.abs(axis.z) * b.d
    const canWalk = navigation(doc, items)
    let heading = 0,
      pitch = 0,
      ground = 0,
      here = ''
    let frame = 0,
      prev = 0,
      width = 0,
      height = 0
    let drag: { x: number; z: number; id: number; heading: number; pitch: number } | undefined
    const keys = new Set<string>(),
      ray = new T.Raycaster()
    const pad = movementPad.current
    let finger: number | undefined,
      sideways = 0,
      forwards = 0
    function endPad(e?: PointerEvent) {
      if (e && e.pointerId !== finger) return
      finger = undefined
      sideways = forwards = 0
      pad?.style.removeProperty('--stick-x')
      pad?.style.removeProperty('--stick-y')
    }
    function padInput(e: PointerEvent) {
      if (!pad || !walk) return
      if (e.type === 'pointerdown' && finger === undefined) {
        finger = e.pointerId
        pad.setPointerCapture(finger)
      }
      if (e.pointerId !== finger) return
      const b = pad.getBoundingClientRect()
      const x = (e.clientX - b.left - b.width / 2) / (b.width * 0.33)
      const y = (e.clientY - b.top - b.height / 2) / (b.height * 0.33)
      const radius = Math.max(1, Math.hypot(x, y))
      sideways = Math.abs(x) < 0.12 ? 0 : x / radius
      forwards = Math.abs(y) < 0.12 ? 0 : -y / radius
      pad.style.setProperty('--stick-x', `${sideways * 36}px`)
      pad.style.setProperty('--stick-y', `${-forwards * 36}px`)
      startMotion()
    }
    const highlight = new T.Box3Helper(
      new T.Box3(),
      new T.Color(getComputedStyle(host).getPropertyValue('--cp-accent').trim()),
    )
    highlight.visible = false
    world.scene.add(highlight)
    const tags = Array.from(host.querySelectorAll<HTMLButtonElement>('[data-room-label]'))
    const dir = new T.Vector3()
    let moving = false
    // The fire only moves while someone on that floor is looking at it, a few times a second.
    const stillness = matchMedia('(prefers-reduced-motion: reduce)')
    let ember = 0
    function kindle(now: number) {
      const { fire } = world
      if (!fire || ember || stillness.matches) return
      if (doc.rooms.find((r) => r.id === here)?.level !== 'main' || eyes.position.distanceTo(fire.at) > 330)
        return
      const seen = fire.at.clone().project(eyes)
      if (seen.z > 1 || Math.abs(seen.x) > 1.4 || Math.abs(seen.y) > 1.9) return
      fire.burn.value = (now / 1000) % 600
      ember = window.setTimeout(() => {
        ember = 0
        request()
      }, 45)
    }
    function draw(now: number) {
      frame = 0
      if (!width || !height) return
      if (moving) advance(now)
      if (walk) eyes.rotation.set(pitch, -heading, 0, 'YXZ')
      camera.updateMatrixWorld()
      if (controls) dir.copy(ortho.position).sub(controls.target).normalize()
      world.cut(dir, eyes.position, here)
      if (walk) kindle(now)
      const chosen = latest.current.selected
      const mesh = chosen?.type === 'item' && world.objects.get(chosen.id)
      highlight.visible = Boolean(mesh && !walk)
      if (mesh && !walk) {
        highlight.box.makeEmpty()
        mesh.traverse((o) => {
          if (o instanceof T.Mesh && o.castShadow) highlight.box.expandByObject(o)
        })
        highlight.box.expandByScalar(0.7)
      }
      if (shading) shading.draw(world.scene, here)
      else engine!.render(world.scene, camera)
      if (walk) return
      const placed: { x: number; y: number; w: number }[] = []
      for (const el of tags) {
        const r = world.rooms.find((r) => r.id === el.dataset.roomLabel)
        if (!r) continue
        const p = center(r)
        const pixel = new T.Vector3(p.x, r.y + 20, p.z).project(ortho)
        const x = ((pixel.x + 1) * width) / 2,
          y = ((1 - pixel.y) * height) / 2,
          half = el.offsetWidth / 2
        const covered = scope === 'all' && world.rooms.some((o) => o.y > r.y && inside(o, p))
        const fits =
          !covered &&
          x > half &&
          y > 24 &&
          x < width - half &&
          y < height - 20 &&
          !placed.some((l) => Math.abs(y - l.y) < 32 && Math.abs(x - l.x) < half + l.w + 6)
        el.style.visibility = fits ? 'visible' : 'hidden'
        if (fits) {
          el.style.left = `${x}px`
          el.style.top = `${y}px`
          placed.push({ x, y, w: half })
        }
      }
    }
    function request() {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    function look() {
      loseFocus()
      const startingRoom = doc.rooms.find((r) => r.id === latest.current.start) ?? world.rooms[0]
      const spot = walkStart(startingRoom, canWalk, doc.rooms)
      if (!spot) {
        latest.current.fail(
          `No open standing space in ${startingRoom.name}. Try another room or move an item.`,
        )
        return
      }
      heading = rad(startingRoom.view?.[2] ?? 155)
      pitch =
        startingRoom.level === 'front' && startingRoom.floor !== 'grass'
          ? 0.135
          : startingRoom.ground
            ? -0.13
            : items.some((i) => i.room === startingRoom.id && i.kind === 'calla')
              ? -0.345
              : items.some((i) => i.room === startingRoom.id && i.kind === 'mattress')
                ? -0.27
                : -0.148
      ground = floorHeight(spot.room, spot.z, spot.x)
      here = spot.room.id
      eyes.position.set(spot.x, ground + 61, spot.z)
      latest.current.travel(here)
    }
    function reset() {
      if (walk) look()
      else if (controls) {
        ortho.position.copy(origin).addScaledVector(up, Math.max(span * 2, 650))
        controls.target.copy(origin)
        ortho.zoom = 1
        controls.update()
        ortho.updateProjectionMatrix()
      }
      request()
    }
    function resize() {
      width = host.clientWidth
      height = host.clientHeight
      if (width < 1 || height < 1) return
      engine!.setSize(width, height, false)
      const aspect = width / height
      eyes.aspect = aspect
      // Widen the vertical field on portrait tablets without stretching the room.
      eyes.fov = clamp(T.MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(39)) / aspect)), 72, 96)
      eyes.updateProjectionMatrix()
      const size = Math.max(projectedSpan(right), projectedSpan(screenUp) * aspect) * 1.13
      ortho.left = -size / 2
      ortho.right = size / 2
      ortho.top = size / aspect / 2
      ortho.bottom = -ortho.top
      ortho.updateProjectionMatrix()
      request()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    if (controls) {
      controls.minPolarAngle = 0.06
      controls.maxPolarAngle = 1.48
      controls.maxZoom = 8
      controls.minZoom = 0.37
      controls.rotateSpeed = 0.77
      controls.zoomToCursor = true
      controls.addEventListener('change', request)
    }
    if (pose.current?.key === shapeKey && controls) {
      ortho.position.copy(pose.current.position)
      controls.target.copy(pose.current.target)
      ortho.zoom = pose.current.zoom
      controls.update()
    } else if (!walk) reset()
    resize()
    actions.current = {
      reset,
      zoom(factor) {
        ortho.zoom = clamp(ortho.zoom * factor, 0.37, 8)
        ortho.updateProjectionMatrix()
        request()
      },
    }
    update.current = request
    function down(e: PointerEvent) {
      if (e.button !== 0) return
      if (drag && e.pointerType === 'touch') {
        if (!walk) drag = undefined
        return
      }
      canvas.focus({ preventScroll: true })
      drag = { x: e.clientX, z: e.clientY, id: e.pointerId, heading, pitch }
      if (walk) canvas.setPointerCapture(e.pointerId)
    }
    function move(e: PointerEvent) {
      if (!walk || !drag || drag.id !== e.pointerId) return
      heading = drag.heading + (e.clientX - drag.x) * 0.005
      pitch = clamp(drag.pitch - (e.clientY - drag.z) * 0.005, -1.48, 1.33)
      request()
    }
    function release(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return
      const click = drag && !walk && Math.hypot(e.clientX - drag.x, e.clientY - drag.z) < 5
      drag = undefined
      if (!click) return
      const rect = canvas.getBoundingClientRect()
      ray.setFromCamera(
        new T.Vector2(
          (2 * (e.clientX - rect.left)) / rect.width - 1,
          1 - (2 * (e.clientY - rect.top)) / rect.height,
        ),
        ortho,
      )
      for (const hit of ray.intersectObjects(world.scene.children)) {
        if (!(hit.object instanceof T.Mesh) || hit.object.material instanceof T.MeshBasicMaterial) continue
        let o: T.Object3D | null = hit.object,
          pick: Selection | undefined,
          hidden = false
        while (o) {
          if (!o.visible) {
            hidden = true
            break
          }
          if (!pick && o.userData.pick) pick = o.userData.pick
          o = o.parent
        }
        if (!hidden && pick) {
          latest.current.pick(pick)
          return
        }
      }
      latest.current.pick(null)
    }
    const held = (...codes: string[]) => Number(codes.some((c) => keys.has(c)))
    function advance(now: number) {
      const seconds = clamp((now - prev) / 1000, 0, 0.05)
      prev = now
      const forward = forwards + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'),
        cross = sideways + held('KeyD') - held('KeyA')
      heading += (held('ArrowRight') - held('ArrowLeft')) * seconds * 1.8
      const step =
        (seconds * (held('ShiftLeft', 'ShiftRight') ? 106 : 62)) / Math.max(1, Math.hypot(forward, cross))
      const p = eyes.position
      for (const [dx, dz] of [
        [step * (Math.sin(heading) * forward + Math.cos(heading) * cross), 0],
        [0, step * (-Math.cos(heading) * forward + Math.sin(heading) * cross)],
      ]) {
        if (!dx && !dz) continue
        const result = canWalk({ x: p.x + dx, z: p.z + dz }, ground)
        if (!result) continue
        p.x += dx
        p.z += dz
        ground = result.y
        if (result.room.id !== here) {
          here = result.room.id
          latest.current.travel(here)
        }
      }
      p.y += (ground + 61 - p.y) * Math.min(1, seconds * 19)
      moving = !!(keys.size || forwards || sideways || Math.abs(ground + 61 - p.y) > 0.05)
      if (moving) request()
    }
    function keyDown(e: KeyboardEvent) {
      if (
        !walk ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        document.querySelector('[role=dialog]') ||
        (e.target instanceof Element && e.target.closest('input,select,textarea'))
      )
        return
      if (
        ![
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ArrowRight',
          'ArrowLeft',
          'ArrowUp',
          'ArrowDown',
          'ShiftLeft',
          'ShiftRight',
        ].includes(e.code)
      )
        return
      e.preventDefault()
      keys.add(e.code)
      startMotion()
    }
    function startMotion() {
      if (!moving) {
        prev = performance.now()
        moving = true
        request()
      }
    }
    const keyUp = (e: KeyboardEvent) => keys.delete(e.code)
    const loseFocus = () => {
      keys.clear()
      endPad()
      drag = undefined
    }
    pad?.addEventListener('pointerdown', padInput)
    pad?.addEventListener('pointermove', padInput)
    pad?.addEventListener('pointerup', endPad)
    pad?.addEventListener('pointercancel', endPad)
    pad?.addEventListener('lostpointercapture', endPad)
    document.addEventListener('visibilitychange', loseFocus)
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', release)
    canvas.addEventListener('pointercancel', loseFocus)
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', loseFocus)
    return () => {
      if (controls)
        pose.current = {
          key: shapeKey,
          position: ortho.position.clone(),
          target: controls.target.clone(),
          zoom: ortho.zoom,
        }
      actions.current = null
      endPad()
      pad?.removeEventListener('pointerdown', padInput)
      pad?.removeEventListener('pointermove', padInput)
      pad?.removeEventListener('pointerup', endPad)
      pad?.removeEventListener('pointercancel', endPad)
      pad?.removeEventListener('lostpointercapture', endPad)
      document.removeEventListener('visibilitychange', loseFocus)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', release)
      canvas.removeEventListener('pointercancel', loseFocus)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', loseFocus)
      cancelAnimationFrame(frame)
      window.clearTimeout(ember)
      observer.disconnect()
      controls?.dispose()
      shading?.dispose()
      highlight.dispose()
      world.dispose()
    }
  }, [doc, items, scope, walk, focus, orbitStart, actions])
  // Walking between rooms only changes the camera, not the whole building.
  useLayoutEffect(() => {
    if (walk) actions.current?.reset()
  }, [actions, doc, items, start, walk])
  useLayoutEffect(() => {
    update.current()
  }, [labels, selected])
  return (
    <div className={`scene-host ${walk ? 'inside' : ''}`} ref={mount}>
      {walk && (
        <div className="move-pad" ref={movementPad} role="group" aria-label="Drag to walk or sidestep">
          <ChevronUp />
          <ChevronRight />
          <ChevronDown />
          <ChevronLeft />
          <span />
        </div>
      )}
      {!walk &&
        !focus &&
        visible(doc, scope).rooms.map((r) => (
          <button
            key={r.id}
            data-room-label={r.id}
            hidden={!labels}
            className={`room-tag ${selected?.id === r.id ? 'active' : ''}`}
            onClick={() => props.pick({ type: 'room', id: r.id })}
          >
            {r.name}
          </button>
        ))}
    </div>
  )
}
