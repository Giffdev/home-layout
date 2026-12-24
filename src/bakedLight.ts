import * as T from 'three'
import stored from './roomLight.json' with { type: 'json' }
import { layoutKey, lightInset, lightPlan, shellKey, wallFace, type LightPlan } from './lightPlan.ts'
import { inside, roomBeyond, thresholds } from './geometry.ts'
import type { Item, Project } from './model.ts'

// A door in the scene: a leaf that swings to an angle, or one that slides along its wall.
export type Hung = { leaf: T.Object3D; relight?: (open: boolean) => void } & (
  { angle: number } | { travel: number }
)
const outdoors = 255
const unlit = 65535

// Light traced ahead of time through the finished rooms. It fits one set of walls; moving furniture
// only swaps the floor and wall maps for ones without furniture shadows.
export function bakedLight(doc: Project, items: Item[], repaint?: () => void) {
  if (!stored.shell || shellKey(doc) !== stored.shell || typeof document === 'undefined') return
  const plan = lightPlan(doc)
  const count = plan.zones.length
  if (count > 24) return
  const furnished = layoutKey(items) === stored.layout
  const held: T.Texture[] = []
  let live = true
  const surfaces = new T.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1)
  const probes = new T.Texture()
  const air = new T.Data3DTexture(new Uint8Array([90, 90, 90, 255]), 1, 1, 1)
  for (const t of [surfaces, probes, air]) {
    t.minFilter = t.magFilter = T.LinearFilter
    t.generateMipmaps = false
    t.colorSpace = T.NoColorSpace
    held.push(t)
  }
  probes.flipY = false
  surfaces.needsUpdate = air.needsUpdate = true
  const image = (url: string, done: (img: HTMLImageElement) => void) => {
    const img = new Image()
    img.onload = () => {
      if (!live) return
      done(img)
      repaint?.()
    }
    img.src = url
  }
  // The placeholders have other dimensions, so their storage can't be reused.
  image(furnished ? stored.full : stored.bare, (img) => {
    surfaces.dispose()
    surfaces.image = unpack(img)
    surfaces.needsUpdate = true
  })
  image(stored.probes, (img) => {
    probes.image = img
    probes.needsUpdate = true
  })
  image(stored.air, (img) => {
    const [width, height, depth] = plan.volume
    air.dispose()
    air.image = { data: unpack(img).data, width, height, depth }
    air.needsUpdate = true
  })
  // The rooms never change while they are lit, so their boxes are compiled into the shader.
  const table = (name: string, pick: (z: LightPlan['zones'][number]) => number[]) =>
    `const vec3 ${name}[${count}]=vec3[${count}](${plan.zones
      .map(
        (z) =>
          `vec3(${pick(z)
            .map((v) => v.toFixed(4))
            .join(',')})`,
      )
      .join(',')});`
  const uniforms = {
    lightSurfaces: { value: surfaces },
    lightAir: { value: air },
    lightProbes: { value: probes },
  }

  function patch(material: T.Material) {
    if (!(material instanceof T.MeshStandardMaterial) || material.userData.lit) return
    material.userData.lit = true
    material.customProgramCacheKey = () => `room-light-${count}`
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 lit;
          varying vec2 vLit;
          varying vec3 vSpot;
          flat varying float vZone;`,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 spot=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          spot=instanceMatrix*spot;
          #endif
          vSpot=(modelMatrix*spot).xyz;
          vLit=lit.x>=65535.?vec2(-1.):lit.xy/65534.;
          vZone=lit.z;`,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D lightSurfaces;
          uniform highp sampler3D lightAir;
          uniform sampler2D lightProbes;
          const vec3 lightVolume=vec3(${plan.volume.map((v) => v.toFixed(1)).join(',')});
          ${table('zoneMin', (z) => z.min)}
          ${table('zoneMax', (z) => z.max)}
          ${table('zoneGrid', (z) => z.grid)}
          ${table('zoneCell', (z) => z.cell)}
          ${table('zoneEye', (z) => z.eye)}
          varying vec2 vLit;
          varying vec3 vSpot;
          flat varying float vZone;
          vec3 airSide(int z,vec3 cell,float axis,float back){
            vec3 g=zoneGrid[z];
            vec3 v=texture(lightAir,(zoneCell[z]+cell+vec3(back*g.x,0.,axis*g.z))/lightVolume).rgb;
            return v*v*${stored.range.toFixed(3)};
          }
          vec3 airLight(int z,vec3 p,vec3 n){
            vec3 low=zoneMin[z]+${lightInset.toFixed(2)},high=zoneMax[z]-${lightInset.toFixed(2)};
            vec3 cell=clamp((p+n*3.-low)/(high-low),0.,1.)*(zoneGrid[z]-1.)+.5;
            vec3 w=n*n;
            return w.x*airSide(z,cell,0.,step(n.x,0.))+w.y*airSide(z,cell,1.,step(n.y,0.))+w.z*airSide(z,cell,2.,step(n.z,0.));
          }
          vec3 probeTile(vec2 e,vec2 at,float size){
            vec3 v=texture2D(lightProbes,(at+1.+e*size)/vec2(${stored.probeSize.map((n) => n.toFixed(1)).join(',')})).rgb;
            return v*v*${stored.probeRange.toFixed(1)};
          }
          vec3 roomGlow(int z,vec3 p,vec3 r,float rough){
            vec3 a=(zoneMax[z]-p)/r,b=(zoneMin[z]-p)/r;
            vec3 far=max(a,b);
            vec3 d=normalize(p+r*max(0.,min(far.x,min(far.y,far.z)))-zoneEye[z]);
            vec3 q=d/(abs(d.x)+abs(d.y)+abs(d.z));
            vec2 e=q.y>=0.?q.xz:(1.-abs(q.zx))*vec2(q.x>=0.?1.:-1.,q.z>=0.?1.:-1.);
            e=e*.5+.5;
            float column=mod(float(z),3.),row=floor(float(z)/3.);
            vec2 at=vec2(column*138.,row*66.);
            float level=clamp((rough-.12)*4.2,0.,3.999);
            if(level<1.)return mix(probeTile(e,at,64.),probeTile(e,at+vec2(66.,0.),32.),level);
            if(level<2.)return mix(probeTile(e,at+vec2(66.,0.),32.),probeTile(e,at+vec2(100.,0.),16.),level-1.);
            if(level<3.)return mix(probeTile(e,at+vec2(100.,0.),16.),probeTile(e,at+vec2(118.,0.),8.),level-2.);
            return mix(probeTile(e,at+vec2(118.,0.),8.),probeTile(e,at+vec2(128.,0.),8.),level-3.);
          }`,
        )
        .replace(
          '#include <envmap_physical_pars_fragment>',
          // Rooms have their own reflections, so skip the outdoor ones there.
          T.ShaderChunk.envmap_physical_pars_fragment.replace(
            /(vec3 getIBL(?:Irradiance|Radiance)\([^)]*\)\s*\{)/g,
            `$1 if(vZone<${count}.)return vec3(0.);`,
          ),
        )
        .replace(
          '#include <lights_fragment_begin>',
          // A lamp's own light has no shadows, so keep it from shining through to the room behind it.
          T.ShaderChunk.lights_fragment_begin.replace(
            'getPointLightInfo( pointLight, geometryPosition, directLight );',
            `$& if(vZone<${count}.){
              int z=int(vZone+.5);
              vec3 lamp=(pointLight.position-viewMatrix[3].xyz)*mat3(viewMatrix);
              if(any(lessThan(lamp,zoneMin[z]))||any(greaterThan(lamp,zoneMax[z])))directLight.color=vec3(0.);
            }`,
          ),
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          if(vZone<${count}.){
            int z=int(vZone+.5);
            vec3 facing=inverseTransformDirection(normal,viewMatrix);
            vec3 light=airLight(z,vSpot,facing);
            if(vLit.x>=0.){
              vec3 plain=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
              vec3 stored=texture2D(lightSurfaces,vLit).rgb;
              // The map holds the flat surface. The air samples add the relief of its texture.
              light=stored*stored*${stored.surfaceRange.toFixed(3)}*clamp((light+.015)/(airLight(z,vSpot,plain)+.015),.55,1.6);
            }
            reflectedLight.indirectDiffuse=light*material.diffuseColor;
            vec3 eye=normalize(vSpot-cameraPosition);
            vec3 bounce=reflect(eye,facing);
            float open=clamp(dot(light,vec3(.333))*2.6+.18,0.2,1.);
            reflectedLight.indirectSpecular=roomGlow(z,vSpot,bounce,material.roughness)*open*
              EnvironmentBRDF(normal,normalize(vViewPosition),material.specularColor,material.specularF90,material.roughness);
          }`,
        )
    }
  }

  // Give every vertex its zone, and give walls, floors and ceilings their place in the light map.
  const near = plan.panels.map((p) => ({ ...p, uu: dot(p.u, p.u), vv: dot(p.v, p.v) }))
  // A face just outside a room belongs to it only if it looks back in, like the inside of a closet, a window
  // reveal or a skylight well. Siding and outdoor trim look away and stay in daylight.
  function zoneAt(p: T.Vector3Like, facing?: T.Vector3) {
    let best = outdoors,
      gap = Infinity
    for (const [n, { min, max, holes }] of plan.zones.entries()) {
      // A face just outside the box belongs to whatever fills the nearest part of it.
      const [x, y, z] = [p.x, p.y, p.z].map((v, n) => Math.max(min[n], Math.min(max[n], v)))
      if (
        holes.some(
          (h) => x > h.x && x <= h.x + h.w && z >= h.z && z < h.z + h.d && y > (h.above ?? -Infinity),
        )
      )
        continue
      const dx = Math.min(p.x - min[0], 0) + Math.max(p.x - max[0], 0),
        dy = Math.min(p.y - min[1], 0) + Math.max(p.y - max[1], 0),
        dz = Math.min(p.z - min[2], 0) + Math.max(p.z - max[2], 0)
      const off = Math.abs(dx) + Math.abs(dy) + Math.abs(dz)
      if (!off) return n
      let reach = 4
      if (facing) {
        const away = (dx * facing.x + dy * facing.y + dz * facing.z) / off
        const straight = Number(!dx) + Number(!dy) + Number(!dz) === 2
        if (away > 0.05) continue
        // The underside of an eave leans toward the wall, but it hangs in the open air.
        if (away < -0.05 && facing.y < -0.5 && !dy) continue
        if (straight) reach = dy > 0 ? 26 : dy ? 4 : away < -0.05 ? 24 : 6
      }
      if (off < reach && off < gap) {
        gap = off
        best = n
      }
    }
    return best
  }
  // A door hangs flush with its own room, so the floor and jambs of its doorway are lit by the room beyond it.
  const doorways = doc.rooms.flatMap((r) =>
    thresholds(r).flatMap(({ opening: o, ...area }) => {
      const next = roomBeyond(doc, r, o)
      const floor = near.find((p) => p.n[1] > 0.99 && plan.zones[p.zone].id === next?.id)
      return floor ? [{ area, y: r.y, top: r.y + o.sill + o.h + 0.5, floor }] : []
    }),
  )
  const seen = new Set<T.BufferGeometry>()
  function dress(mesh: T.Mesh) {
    const { geometry, matrixWorld: m } = mesh
    const { position } = geometry.attributes
    const lit = new Uint16Array(position.count * 4)
    const p = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
    const normal = new T.Vector3(),
      edge = new T.Vector3()
    // A closed door lies in the plane of its wall, but it swings away from the light stored there.
    let moves = false
    mesh.traverseAncestors((a) => (moves ||= !!a.userData.moves))
    if ([mesh.material].flat().every((m) => m.userData.daylight)) {
      for (let n = 0; n < position.count; n++) lit.set([unlit, unlit, outdoors, 0], n * 4)
    } else if (geometry.index || mesh instanceof T.InstancedMesh) {
      if (!geometry.boundingSphere) geometry.computeBoundingSphere()
      p[0]
        .copy(mesh instanceof T.InstancedMesh ? p[0].set(0, 6, 0) : geometry.boundingSphere!.center)
        .applyMatrix4(m)
      const middle = zoneAt(p[0])
      // A plain box keeps four corners per side. Each side of a door takes the light of the room it faces.
      const sides =
        geometry.type === 'BoxGeometry' && position.count === 24 && !(mesh instanceof T.InstancedMesh)
      for (let n = 0; n < position.count; n += sides ? 4 : 1) {
        let zone = middle
        if (sides) {
          p[1].fromBufferAttribute(position, n).applyMatrix4(m)
          p[2].fromBufferAttribute(position, n + 3).applyMatrix4(m)
          normal.fromBufferAttribute(geometry.attributes.normal, n).transformDirection(m)
          edge.addVectors(p[1], p[2]).multiplyScalar(0.5).addScaledVector(normal, 0.3)
          zone = zoneAt(edge, normal)
          if (zone === outdoors) zone = middle
        }
        for (let j = 0; j < (sides ? 4 : 1); j++) lit.set([unlit, unlit, zone, 0], (n + j) * 4)
      }
    } else {
      const count = Math.floor(position.count / 3)
      const center = new Float32Array(count * 3),
        facing = new Float32Array(count * 3)
      for (let t = 0; t < count; t++) {
        for (let j = 0; j < 3; j++) p[j].fromBufferAttribute(position, t * 3 + j).applyMatrix4(m)
        normal.subVectors(p[1], p[0]).cross(edge.subVectors(p[2], p[0])).normalize()
        if (m.determinant() < 0) normal.negate()
        normal.toArray(facing, t * 3)
        edge
          .addVectors(p[0], p[1])
          .add(p[2])
          .divideScalar(3)
          .toArray(center, t * 3)
        // The two halves of a flat side are lit as one, so no seam runs across it from corner to corner.
        const last = (t - 1) * 3
        if (t % 2 && twins(position, t * 3 - 3) && normal.dot(p[0].fromArray(facing, last)) > 0.9999)
          for (let j = 0; j < 3; j++)
            center[last + j] = center[t * 3 + j] = (center[last + j] + center[t * 3 + j]) / 2
      }
      for (let n = 0; n < count * 3; n += 3) {
        for (let j = 0; j < 3; j++) p[j].fromBufferAttribute(position, n + j).applyMatrix4(m)
        normal.fromArray(facing, n)
        const [cx, cy, cz] = center.subarray(n, n + 3)
        let zone = zoneAt({ x: cx + normal.x * 0.3, y: cy + normal.y * 0.3, z: cz + normal.z * 0.3 }, normal)
        const way = doorways.find((d) => cy > d.y - 0.1 && cy < d.top && inside(d.area, { x: cx, z: cz }))
        if (way && !moves) zone = way.floor.zone
        // Along its edge the stored light is dimmed by the wall, so a doorway's floor uses what is a step inside.
        const sill = way && normal.y > 0.99 && cy < way.y + 0.1 ? way.floor : undefined
        const rim = sill ? 3 : 0
        const panel =
          sill ||
          near.find(({ o, n: face, u, v, uu, vv }) => {
            if (moves) return false
            if (face[0] * normal.x + face[1] * normal.y + face[2] * normal.z < 0.999) return false
            const d = [cx - o[0], cy - o[1], cz - o[2]] as const
            // Anything standing proud of the surface, such as a frame or a mantel, is lit by the air samples.
            const off = dot(d, face) - (Math.abs(face[1]) > 0.5 ? 0 : wallFace)
            if (Math.abs(off) > 0.055) return false
            const s = dot(d, u) / uu,
              t = dot(d, v) / vv
            return s > -0.004 && s < 1.004 && t > -0.004 && t < 1.004
          })
        if (panel) zone = panel.zone
        for (let j = 0; j < 3; j++) {
          let x = unlit,
            y = unlit
          if (panel) {
            const d = [p[j].x - panel.o[0], p[j].y - panel.o[1], p[j].z - panel.o[2]] as const
            const [a, b] = [rim / Math.sqrt(panel.uu), rim / Math.sqrt(panel.vv)]
            const s = Math.min(1 - a, Math.max(a, dot(d, panel.u) / panel.uu)),
              t = Math.min(1 - b, Math.max(b, dot(d, panel.v) / panel.vv))
            const [ax, ay, w, h] = panel.at
            x = Math.round(((ax + 0.5 + s * (w - 1)) / plan.atlas[0]) * 65534)
            y = Math.round(((ay + 0.5 + t * (h - 1)) / plan.atlas[1]) * 65534)
          }
          lit.set([x, y, zone, 0], (n + j) * 4)
        }
      }
    }
    const attribute = new T.BufferAttribute(lit, 4)
    if (!seen.has(geometry) && !geometry.userData.shared) {
      seen.add(geometry)
      geometry.setAttribute('lit', attribute)
      return
    }
    // The same shape stands in more than one room: share its data but not its room.
    const own = new T.BufferGeometry()
    own.index = geometry.index
    for (const [name, a] of Object.entries(geometry.attributes)) if (name !== 'lit') own.setAttribute(name, a)
    own.groups = geometry.groups
    own.boundingSphere = geometry.boundingSphere
    own.setAttribute('lit', attribute)
    mesh.geometry = own
    copies.push(own)
  }
  const copies: T.BufferGeometry[] = []
  // Shut, each side of a door takes the light of the room it faces, or of the open air. Open, it stands inside one
  // room, and both sides are lit by that. The front door would otherwise keep daylight on its face indoors.
  function hang(door: Hung) {
    const { leaf } = door
    const shut = leaf.rotation.y
    const lights = new Map<T.Mesh, T.BufferAttribute[]>()
    const box = new T.Box3().setFromObject(leaf).applyMatrix4(leaf.matrixWorld.clone().invert())
    const p = new T.Vector3(),
      n = new T.Vector3()
    for (const turn of 'angle' in door ? [0, door.angle] : [0]) {
      if ('angle' in door) leaf.rotation.y = turn
      leaf.updateMatrixWorld(true)
      const whole = turn ? zoneAt(leaf.localToWorld(box.getCenter(p))) : undefined
      const back = leaf.matrixWorld.clone().invert()
      leaf.traverse((mesh) => {
        if (!(mesh instanceof T.Mesh)) return
        const { position, normal } = mesh.geometry.attributes
        const local = back.clone().multiply(mesh.matrixWorld)
        const lit = new Uint16Array(position.count * 4)
        for (let v = 0; v < position.count; v++) {
          let zone = whole
          if (zone === undefined) {
            p.fromBufferAttribute(position, v).applyMatrix4(local)
            n.fromBufferAttribute(normal, v).transformDirection(local)
            const side = Math.abs(n.z) > 0.25 ? n.z : p.z || 1
            zone = zoneAt(leaf.localToWorld(p.setZ(Math.sign(side) * 6.5)))
          }
          lit.set([unlit, unlit, zone, 0], v * 4)
        }
        lights.set(mesh, [...(lights.get(mesh) ?? []), new T.BufferAttribute(lit, 4)])
      })
    }
    if ('angle' in door) leaf.rotation.y = shut
    leaf.updateMatrixWorld(true)
    let now: boolean | undefined
    door.relight = (open) => {
      if (open === now) return
      now = open
      for (const [mesh, [closed, ajar]] of lights)
        mesh.geometry.setAttribute('lit', open && ajar ? ajar : closed)
    }
    door.relight(false)
  }
  return {
    furnished,
    apply(scene: T.Scene, doors: Hung[] = []) {
      scene.updateMatrixWorld(true)
      scene.traverse((mesh) => {
        if (!(mesh instanceof T.Mesh)) return
        for (const m of [mesh.material].flat()) patch(m)
        dress(mesh)
      })
      doors.forEach(hang)
    },
    dispose() {
      live = false
      for (const t of held) t.dispose()
      for (const g of copies) g.dispose()
    },
  }
}
// Stored light arrives as brightness, red tint and blue tint side by side in gray, because the image format
// keeps color at half the sharpness and would leave blocks of tint on plain walls.
function unpack(img: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0)
  const from = ctx.getImageData(0, 0, img.width, img.height).data
  const width = img.width / 3,
    height = img.height
  const cells = new Uint8ClampedArray(width * height * 4)
  for (let y = 0, n = 0; y < height; y++)
    for (let x = 0; x < width; x++, n += 4) {
      const at = (y * img.width + x) * 4
      const red = (from[at + width * 4] - 128) / 2,
        blue = (from[at + width * 8] - 128) / 2
      const green = from[at] - (red + blue) / 4
      cells[n] = green + red
      cells[n + 1] = green
      cells[n + 2] = green + blue
      cells[n + 3] = 255
    }
  return { data: new Uint8Array(cells.buffer), width, height }
}
// Whether the triangle starting at a vertex shares a whole edge with the next one.
function twins(position: T.BufferAttribute | T.InterleavedBufferAttribute, n: number) {
  let shared = 0
  for (let a = n; a < n + 3; a++)
    for (let b = n + 3; b < n + 6; b++)
      if (
        position.getX(a) === position.getX(b) &&
        position.getY(a) === position.getY(b) &&
        position.getZ(a) === position.getZ(b)
      )
        shared++
  return shared === 2
}
const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export type BakedLight = NonNullable<ReturnType<typeof bakedLight>>
