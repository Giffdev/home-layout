import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, LandPlot } from 'lucide-react'
import { homeArea, roomArea } from './area.ts'
import { levelNames, outside, type Item, type Project, type Room, type Scope } from './model.ts'

const feet = (area: number, nearest = 1) => (Math.round(area / nearest) * nearest).toLocaleString('en-US')

// Square footage of the floor being shown and of the whole home, with a card that lists every part of it.
export function AreaNote({
  doc,
  items,
  scope,
  room,
}: {
  doc: Project
  items: Item[]
  scope: Scope
  room?: Room
}) {
  const [open, setOpen] = useState(false)
  const area = useMemo(() => homeArea(doc, items), [doc, items])
  useEffect(() => {
    if (!open) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [open])
  if (!area.levels.length) return null
  const level = area.levels.find((l) => l.level === scope)
  // Rounded floor by floor, so the floors listed add up to the home.
  const whole = area.levels.reduce((sum, l) => sum + Math.round(l.area), 0)
  const here = room ? roomArea(room) : level?.area
  const record = doc.publicRecord
  return (
    <div className="area-note">
      <button
        aria-expanded={open}
        aria-controls="floor-area"
        title="Show the area of each floor, the garage and the yard"
        onClick={() => setOpen(!open)}
      >
        <LandPlot />
        {here !== undefined && (
          <>
            <b>{feet(here, room && outside(room) ? 10 : 1)} sq ft</b>
            <i aria-hidden="true">·</i>
          </>
        )}
        <span>Home {feet(whole)} sq ft</span>
        <ChevronDown className="end" />
      </button>
      {open && (
        <section id="floor-area" className="area-card floater" aria-label="Floor area">
          <dl>
            <div className="sum">
              <dt>Finished home</dt>
              <dd>{feet(whole)} sq ft</dd>
            </div>
            {area.levels.map((l) => (
              <div key={l.level}>
                <dt>{levelNames[l.level]}</dt>
                <dd>{feet(l.area)}</dd>
              </div>
            ))}
          </dl>
          <h2>Listed separately</h2>
          <dl>
            {area.garage > 1 && (
              <div>
                <dt>Garage</dt>
                <dd>{feet(area.garage)}</dd>
              </div>
            )}
            {area.outdoors.map((line) => (
              <div key={line.name}>
                <dt>{line.name}</dt>
                <dd>{feet(line.area, 10)}</dd>
              </div>
            ))}
            {record?.lot && (
              <div className="sum">
                <dt>Whole lot</dt>
                <dd>{feet(record.lot)} sq ft</dd>
              </div>
            )}
          </dl>
          <p>
            Floors are measured to the outside of the walls, the way homes are listed, and stairs count once.
            Rooms on their own are measured inside the walls. Outdoor areas are to the nearest 10 sq ft.
          </p>
          {record?.finished && (
            <p>
              County record: {feet(record.finished)} sq ft finished
              {record.garage ? `, ${feet(record.garage)} sq ft garage` : ''}
              {record.lot ? `, ${feet(record.lot)} sq ft lot` : ''}.
            </p>
          )}
        </section>
      )}
    </div>
  )
}
