import * as T from 'three'

// Size in inches of one repeat of the material's scan, stored when the material is made.
export const scanInches = (material: T.Material | T.Material[]): number | undefined =>
  Array.isArray(material) ? undefined : material.userData.inches

// Painted walls and ceilings carry one texture across every piece in the same plane, so no joint shows between them.
export function mapInPlace(copy: T.BufferGeometry, place: T.Matrix4, inches: number) {
  const { position } = copy.attributes
  const uv = new Float32Array(position.count * 2)
  const corners = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
  const [a, b, c] = corners,
    normal = new T.Vector3(),
    edge = new T.Vector3()
  for (let n = 0; n < position.count; n += 3) {
    for (const [j, p] of corners.entries()) p.fromBufferAttribute(position, n + j).applyMatrix4(place)
    normal.subVectors(b, a).cross(edge.subVectors(c, a))
    const [x, y, z] = normal.toArray().map(Math.abs)
    for (const [j, p] of corners.entries())
      uv.set([(x > y && x > z ? p.z : p.x) / inches, (y > x && y > z ? p.z : p.y) / inches], (n + j) * 2)
  }
  copy.setAttribute('uv', new T.BufferAttribute(uv, 2))
}

// Lay the scan over a part at its real size, with the grain along the part's longest side.
// Expects an unindexed copy of the geometry, still in the part's own coordinates.
export function mapInInches(
  copy: T.BufferGeometry,
  round: boolean,
  scale: T.Vector3,
  inches: number,
  seed: number,
) {
  const { position } = copy.attributes
  const uv = new Float32Array(position.count * 2)
  if (!copy.boundingBox) copy.computeBoundingBox()
  const box = copy.boundingBox!
  const span = [
    (box.max.x - box.min.x) * scale.x,
    (box.max.y - box.min.y) * scale.y,
    (box.max.z - box.min.z) * scale.z,
  ]
  const grain = span.indexOf(Math.max(...span))
  // Neighbouring parts start at different places on the scan, so they don't repeat.
  const shiftU = (seed * 0.61803) % 1,
    shiftV = (seed * 0.41421) % 1
  const size = [scale.x, scale.y, scale.z]
  const point = (n: number) => [
    position.getX(n) * size[0],
    position.getY(n) * size[1],
    position.getZ(n) * size[2],
  ]
  for (let n = 0; n < position.count; n += 3) {
    const a = point(n),
      b = point(n + 1),
      c = point(n + 2)
    const normal = [
      (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    ].map(Math.abs)
    const facing = normal.indexOf(Math.max(...normal))
    if (round && facing !== 1) {
      const radius = (span[0] + span[2]) / 4
      const turn = [a, b, c].map((p) => Math.atan2(p[2], p[0]))
      for (let j = 1; j < 3; j++)
        while (Math.abs(turn[j] - turn[0]) > Math.PI)
          turn[j] += turn[j] < turn[0] ? 2 * Math.PI : -2 * Math.PI
      for (const [j, p] of [a, b, c].entries())
        uv.set([p[1] / inches + shiftU, (turn[j] * radius) / inches + shiftV], (n + j) * 2)
      continue
    }
    const axes = [0, 1, 2].filter((axis) => axis !== facing)
    const [u, v] = axes[0] === grain || facing === grain ? axes : [axes[1], axes[0]]
    for (const [j, p] of [a, b, c].entries())
      uv.set([p[u] / inches + shiftU, p[v] / inches + shiftV], (n + j) * 2)
  }
  copy.setAttribute('uv', new T.BufferAttribute(uv, 2))
}
