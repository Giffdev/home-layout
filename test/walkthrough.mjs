import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { readProject } from '../src/model.ts'
import {
  distance,
  floorHeight,
  itemIssues,
  navigation,
  roomIssues,
  stairPath,
  walkStart,
} from '../src/geometry.ts'

// node test/walkthrough.mjs project.json [space-id ...]   Spaces named after the file may be out of reach on foot.
const [file, ...closed] = process.argv.slice(2)
const doc = readProject(JSON.parse(readFileSync(file, 'utf8')))
const items = doc.layouts[0].items
const walk = navigation(doc, items)
const issues = [],
  starts = new Map()
for (const r of doc.rooms) {
  const start = walkStart(r, walk, doc.rooms)
  if (!start) issues.push(`No start in ${r.id}`)
  else starts.set(r.id, start)
  issues.push(...roomIssues(r, doc).map((text) => `${r.id}: ${text}`))
  for (const i of items.filter((item) => item.room === r.id)) {
    if (i.inventoryId && !doc.inventory.some((a) => a.id === i.inventoryId))
      issues.push(`Missing record for ${i.id}`)
    issues.push(...itemIssues(i, r, items, doc.stairs, doc.rooms).map((text) => `${i.id}: ${text}`))
  }
}
for (const s of doc.stairs) {
  for (const ascending of [true, false]) {
    const route = stairPath(s, 8)
    if (!ascending) route.reverse()
    let height = doc.rooms.find((r) => r.id === (ascending ? s.low : s.high)).y
    const dest = doc.rooms.find((r) => r.id === (ascending ? s.high : s.low))
    // A flight between open ground and paving meets each at its own height, give or take a tuft.
    const slack = doc.rooms.some((r) => r.ground && [s.low, s.high].includes(r.id)) ? 1 : 0.01
    let reached, end
    for (let j = 1; j < route.length; j++) {
      const a = route[j - 1],
        b = route[j],
        steps = Math.ceil(distance(a, b) * 2)
      for (let n = 0; n <= steps; n++) {
        const point = { x: a.x + ((b.x - a.x) * n) / steps, z: a.z + ((b.z - a.z) * n) / steps }
        const floor = walk(point, height)
        if (!floor) {
          issues.push(`${s.id} blocked ${ascending ? 'up' : 'down'} at ${point.x}, ${point.z} from ${height}`)
          break
        }
        if (ascending ? floor.y < height - slack : floor.y > height + slack)
          issues.push(`Reversed rise on ${s.id}`)
        height = floor.y
        reached = floor.room.id
        end = point
      }
    }
    const level = dest.ground && end ? floorHeight(dest, end.z, end.x) : dest.y
    if (reached !== dest.id || Math.abs(height - level) > (dest.ground ? 0.5 : 0))
      issues.push(`${s.id} did not reach ${dest.id}: ended in ${reached} at ${height}`)
  }
}
for (const parked of [true, false]) {
  const canWalk = parked
    ? walk
    : navigation(
        doc,
        items.filter((i) => i.kind !== 'sedan'),
      )
  const seed = doc.rooms[0],
    start = walkStart(seed, canWalk)
  const queue = [{ ...start, y: seed.y }],
    seen = new Set(),
    visited = new Set()
  for (let n = 0; n < queue.length; n++) {
    const { x, z, y } = queue[n]
    for (const [dx, dz] of [
      [2, 0],
      [-2, 0],
      [0, -2],
      [0, 2],
    ]) {
      const pos = { x: x + dx, z: z + dz },
        key = `${pos.x},${pos.z},${Math.round(y / 5)}`
      if (seen.has(key)) continue
      seen.add(key)
      const dest = canWalk(pos, y)
      if (dest) {
        visited.add(dest.room.id)
        queue.push({ ...pos, y: dest.y })
      }
    }
  }
  console.log(
    `Walkable on 2-inch grid: ${visited.size} of ${doc.rooms.length}, car ${parked ? 'present' : 'hidden'}`,
  )
  for (const r of doc.rooms)
    if (!visited.has(r.id) && !closed.includes(r.id)) issues.push(`Not reachable: ${r.id}`)
  // A visitor can walk to the rest of the home from every start.
  for (const [id, start] of starts)
    if (!queue.some((p) => distance(p, start) < 2)) issues.push(`Walled in at the start of ${id}`)
}
console.log(
  'Model:',
  items.length,
  'objects,',
  doc.inventory.length,
  'records,',
  doc.inventory.reduce((a, i) => a + i.qty, 0),
  'units or sets',
)
assert.deepEqual(issues, [])
