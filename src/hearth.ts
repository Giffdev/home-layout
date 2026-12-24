import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { gather, molded, type Step, type V3 } from './forms.ts'
import { seeded, type Kit } from './surfaces.ts'

// The opening behind the glass, in inches above the hearth, and how far it goes back into the chimney.
export const firebox = { w: 26.8, low: 8.4, high: 25.2, deep: 11.6 }

const noise = `
  uniform float burn;
  float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float drift(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),mix(grain(i+vec2(0.,1.)),grain(i+vec2(1.,1.)),f.x),f.y);
  }`

// Light that is added to whatever is behind it, and changes with the clock of the fire.
function glowing(k: Kit, key: string, paint: string) {
  const name = `fire-${key}`
  if (!k.shades.has(name)) {
    const material = new T.MeshBasicMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    })
    Object.assign(material, { defines: { USE_UV: '' } })
    material.customProgramCacheKey = () => name
    material.onBeforeCompile = (shader) => {
      shader.uniforms.burn = k.burn
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>${noise}`)
        .replace('#include <map_fragment>', paint)
    }
    k.shades.set(name, material)
  }
  return k.shades.get(name)!
}
const tongues = (seed: number) => `
  float y=vUv.y,s=${seed.toFixed(1)};
  float x=vUv.x+(drift(vec2(y*2.2-burn*1.1,s))-.5)*.32*y;
  float reach=max(0.,1.-pow(abs(x-.5)*2.,2.4))*(.3+.7*drift(vec2(x*6.+s*7.,burn*.55+s)));
  float torn=drift(vec2(x*9.+s*3.,y*4.5-burn*2.6))*.6+drift(vec2(x*19.,y*9.-burn*4.2))*.4;
  float body=reach-y*(.8+.5*torn)+.12*(torn-.5);
  vec3 hue=mix(vec3(1.,.17,.012),vec3(1.,.5,.1),smoothstep(.04,.26,body));
  hue=mix(hue,vec3(1.,.82,.42),smoothstep(.26,.52,body));
  diffuseColor=vec4(hue*1.25,smoothstep(0.,.2,body)*smoothstep(0.,.05,y)*.92);`
// Strongest at the foot of the glass, fading out across the floor.
const cast = `
  vec2 off=vec2((vUv.x-.5)*2.1,(1.-vUv.y)*1.15);
  float near=max(0.,1.-length(off));
  diffuseColor=vec4(vec3(1.,.42,.13)*(.2+.05*drift(vec2(burn*2.3,3.))+.03*drift(vec2(burn*6.1,8.))),near*near);`

// Charred on top and lit from below. The fire lights its own box, so nothing in there waits for the room's lamps.
function paintByFire(shape: T.BufferGeometry, dark: V3, heat: number, reach: number, from: V3, look = 1) {
  const { position, normal } = shape.attributes
  const color = new Float32Array(position.count * 3)
  const flame = new T.Vector3(...from),
    p = new T.Vector3(),
    n = new T.Vector3()
  for (let v = 0; v < position.count; v++) {
    p.fromBufferAttribute(position, v)
    n.fromBufferAttribute(normal, v).multiplyScalar(look)
    const toward = flame.clone().sub(p),
      far = toward.length()
    const facing = Math.max(0, 0.35 + 0.65 * n.dot(toward.normalize()))
    const lit = (heat * facing) / (1 + (far / reach) ** 2)
    color.set([dark[0] + lit, dark[1] + lit * 0.3, dark[2] + lit * 0.06], v * 3)
  }
  shape.setAttribute('color', new T.BufferAttribute(color, 3))
  return shape
}
const self = (k: Kit, side: T.Side) => {
  const key = `fire-self-${side}`
  if (!k.shades.has(key)) k.shades.set(key, new T.MeshBasicMaterial({ vertexColors: true, side }))
  return k.shades.get(key)!
}

function logs() {
  const random = seeded(23)
  const pieces: [V3, V3, number][] = [
    [[-9.6, 11.1, -8], [9.8, 11.4, -7.4], 1.75],
    [[-8.8, 10.7, -3.6], [8.6, 10.5, -4.1], 1.35],
    [[-7.6, 12.6, -2.9], [-1.4, 14.6, -8.6], 1.2],
    [[6.9, 12.5, -3], [1.6, 14.9, -8.2], 1.15],
    [[-4.6, 13.7, -5.2], [5.8, 15.3, -6.4], 1],
  ]
  return mergeGeometries(
    pieces.map(([a, b, r]) => {
      const from = new T.Vector3(...a),
        to = new T.Vector3(...b),
        way = to.clone().sub(from)
      const log = new T.CylinderGeometry(r * 0.88, r, way.length(), 11, 9)
      const { position } = log.attributes
      for (let v = 0; v < position.count; v++) {
        const by = 0.9 + random() * 0.2
        position.setX(v, position.getX(v) * by)
        position.setZ(v, position.getZ(v) * by)
      }
      log.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize()))
      log.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
      log.computeVertexNormals()
      return paintByFire(log, [0.012, 0.008, 0.006], 0.9, 3.6, [0, 10.2, -5.4])
    }),
  )!
}

function embers() {
  const random = seeded(61)
  const bed = new T.PlaneGeometry(22, 9, 44, 18).rotateX(-Math.PI / 2).toNonIndexed()
  const { position } = bed.attributes
  const color = new Float32Array(position.count * 3)
  for (let t = 0; t < position.count; t += 3) {
    const x = position.getX(t) / 11,
      z = position.getZ(t) / 4.5
    const hot = Math.max(0, 1 - Math.hypot(x, z * 0.7)) * (0.25 + random() * 1.1) * (random() < 0.3 ? 0.2 : 1)
    for (let v = t; v < t + 3; v++) {
      const edge = Math.hypot(position.getX(v) / 11, position.getZ(v) / 4.5)
      position.setY(
        v,
        0.9 * Math.max(0, 1 - edge) + Math.sin(position.getX(v) * 3.1 + position.getZ(v) * 5.3) * 0.2,
      )
      color.set([0.01 + hot * 0.95, 0.006 + hot * hot * 0.24, 0.004 + hot * hot * 0.03], v * 3)
    }
  }
  bed.setAttribute('color', new T.BufferAttribute(color, 3))
  return bed.translate(0, firebox.low + 0.5, -5.6)
}

const plain: Step[] = [
  [0, -0.22],
  [0.3, 0],
  [0.75, 0],
  [1.05, -0.14],
  [1.3, -0.16],
]

// A flush gas fireplace in a painted surround, burning: gray tile, a black metal front with
// louvers over and under the glass, logs and a low fire. Local z runs from the wall into the room.
export function hearth(k: Kit, g: T.Object3D, width: number, h: number) {
  const head = 9.9,
    post = 9.5,
    open = h - head,
    tile = width - post * 2
  for (const side of [-1, 1]) {
    const x = side * (width - post) * 0.5
    k.box(g, x, open / 2, 0.6, post, open, 1.2, 'trim')
    k.box(g, x, 2.6, 0.8, post + 0.3, 5.2, 1.6, 'trim', 0.12)
    k.add(g, molded(k, post - 2.8, open - 9.6, plain), 'trim', x, open / 2 + 2.2, 1.42)
    k.add(g, molded(k, post - 1.4, head - 3, plain), 'trim', x, h - head / 2, 1.82)
  }
  k.box(g, 0, h - head / 2, 0.8, width, head, 1.6, 'trim')
  k.add(g, molded(k, tile - 1.6, head - 3, plain), 'trim', 0, h - head / 2, 1.82)
  // A cove under the shelf that rests on it.
  k.box(g, 0, h - 0.7, 1.9, width + 1.4, 1.4, 3.8, 'trim', 0.5)
  // Tile around the metal front, with dark joints between the pieces.
  const metal = { w: 31.6, h: 31.6 }
  const beside = (tile - metal.w) / 2,
    above = open - metal.h
  for (const side of [-1, 1]) {
    const x = side * (metal.w + beside) * 0.5
    k.box(g, x, metal.h / 2, 0.08, beside, metal.h, 0.16, 'smoke')
    for (const [low, high] of [
      [0, 9.4],
      [9.4, 21.4],
      [21.4, metal.h],
    ])
      k.box(g, x, (low + high) / 2, 0.2, beside - 0.14, high - low - 0.14, 0.4, 'stone')
  }
  k.box(g, 0, metal.h + above / 2, 0.08, tile, above, 0.16, 'smoke')
  for (const [from, to] of [
    [-tile / 2, -7.4],
    [-7.4, 8.4],
    [8.4, tile / 2],
  ])
    k.box(g, (from + to) / 2, metal.h + above / 2, 0.2, to - from - 0.14, above - 0.14, 0.4, 'stone')
  // The metal front.
  const { w, low, high, deep } = firebox
  for (const side of [-1, 1])
    k.box(g, side * (metal.w / 2 - 1.2), metal.h / 2, 0.5, 2.4, metal.h, 1, 'iron', 0.1)
  k.box(g, 0, metal.h - 0.7, 0.5, metal.w - 4.6, 1.4, 1, 'iron', 0.1)
  k.box(g, 0, 0.6, 0.5, metal.w - 4.6, 1.2, 1, 'iron', 0.1)
  k.box(g, 0, high + 0.65, 0.75, metal.w - 4.6, 1.3, 1.5, 'iron', 0.2)
  k.box(g, 0, low - 0.55, 0.6, metal.w - 4.6, 1.1, 1.2, 'iron', 0.15)
  for (const [from, to] of [
    [1.2, low - 1.1],
    [high + 1.3, metal.h - 1.4],
  ]) {
    k.box(g, 0, (from + to) / 2, 0.06, metal.w - 4.6, to - from, 0.1, 'black')
    const rows = Math.round((to - from) / 0.62)
    const slats: [V3, V3][] = Array.from({ length: rows }, (_, n) => [
      [0, from + ((n + 0.5) * (to - from)) / rows, 0.42],
      [metal.w - 4.8, 0.2, 0.62],
    ])
    k.add(
      g,
      gather(k, `hearth-louvers:${from}`, () => new T.BoxGeometry(), slats),
      'metal',
      0,
      0,
      0,
    )
  }
  for (const [x, y, across, tall] of [
    [0, low + 0.14, w, 0.28],
    [0, high - 0.14, w, 0.28],
    [-w / 2 + 0.14, (low + high) / 2, 0.28, high - low],
    [w / 2 - 0.14, (low + high) / 2, 0.28, high - low],
  ])
    k.box(g, x, y, 0.55, across, tall, 0.3, 'stainless')
  // The fire, in a box of its own behind the glass.
  const quiet = (mesh: T.Mesh) => {
    mesh.castShadow = mesh.receiveShadow = false
    return mesh
  }
  const shell = k.geometry('firebox', () =>
    paintByFire(
      new T.BoxGeometry(w, high - low, deep, 18, 12, 8).translate(0, (low + high) / 2, 0.2 - deep / 2),
      [0.007, 0.006, 0.006],
      0.42,
      5.2,
      [0, 14, -6],
      -1,
    ),
  )
  quiet(k.add(g, shell, self(k, T.BackSide), 0, 0, 0))
  quiet(k.add(g, k.geometry('hearth-embers', embers), self(k, T.DoubleSide), 0, 0, 0))
  quiet(k.add(g, k.geometry('hearth-logs', logs), self(k, T.FrontSide), 0, 0, 0))
  const sheet = k.geometry('flame', () => new T.PlaneGeometry(1, 1).translate(0, 0.5, 0))
  for (const [n, [x, y, z, across, tall]] of [
    [-0.6, 11, -7.2, 18, 13.5],
    [1.4, 11.4, -5.6, 13.5, 11.5],
    [-2.2, 10.6, -4, 9.5, 8],
  ].entries()) {
    const flame = quiet(k.add(g, sheet, glowing(k, `flame-${n}`, tongues(n * 2 + 1.3)), x, y, z))
    flame.scale.set(across, tall, 1)
    flame.renderOrder = 2 + n
  }
  const pool = quiet(
    k.add(
      g,
      k.geometry('fire-pool', () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
      glowing(k, 'pool', cast),
      0,
      0.32,
      21.6,
    ),
  )
  pool.scale.set(66, 1, 42)
  pool.renderOrder = 2
  k.box(g, 0, (low + high) / 2, 0.42, w - 0.4, high - low - 0.4, 0.06, k.clearGlass()).castShadow = false
  k.fires.push(pool)
}
