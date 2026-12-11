'use client'
import { useState } from 'react'
import type { Field } from '@brgv/item'
import { Controls } from '@brgv/thread/ui/controls'
import { Row, Specimen } from './specimen.tsx'

// A tile's controls: numbers in a range, one of a list, and a colour role.
const TILE: Field[] = [
  { path: 'size', title: 'Size (m)', says: 'How long each side is.', type: 'number', min: 1, max: 8, step: 0.5, default: 4 },
  { path: 'corner', title: 'Corner (m)', says: 'How round its corners are.', type: 'number', min: 0, max: 2, step: 0.1, default: 0.4 },
  { path: 'edge', title: 'Edge', says: 'What its edge is lit with.', type: 'select', options: ['line', 'glow', 'none'], default: 'line' },
  { path: 'colour', title: 'Colour', says: 'The colour of its face.', type: 'select', options: ['tile-black', 'tile-white', 'tile-blue', 'tile-red', 'tile-green', 'tile-violet'], default: 'tile-black' },
]

// A sky's controls, sorted into groups: each group is a tab.
const SKY: Field[] = [
  { path: 'light.strength', title: 'Strength', says: 'How bright the light is.', group: 'Light', type: 'number', min: 0, max: 2, step: 0.1, default: 1 },
  { path: 'light.height', title: 'Height (°)', says: 'How high the light stands over the land.', group: 'Light', type: 'number', min: 0, max: 90, step: 5, default: 30 },
  { path: 'haze.height', title: 'Height (m)', says: 'How high the haze reaches.', group: 'Haze', type: 'number', min: 0, max: 40, step: 1, default: 12 },
]

const defaults = (fields: Field[]) => Object.fromEntries(fields.map(field => [field.path, field.default]))

function Tile() {
  const [values, setValues] = useState<Record<string, unknown>>(defaults(TILE))
  return <Controls label="Tile controls" fields={TILE} values={values} onChange={(path, value) => setValues(v => ({ ...v, [path]: value }))} onReset={() => setValues(defaults(TILE))} copyAs="motifs/tile" />
}

function Sky() {
  const [values, setValues] = useState<Record<string, unknown>>(defaults(SKY))
  return <Controls label="Sky controls" fields={SKY} values={values} onChange={(path, value) => setValues(v => ({ ...v, [path]: value }))} onReset={() => setValues(defaults(SKY))} resetLabel="Reset sky" />
}

function Held() {
  const [values, setValues] = useState<Record<string, unknown>>({ ...defaults(TILE), corner: 1.6 })
  // A tile's corner can be no rounder than half its side, and here the item's rules stop it at 1.
  return <Controls label="Tile controls, held by its rules" fields={TILE.slice(0, 2)} values={values} limits={{ corner: { min: 0, max: 1, allowed: Number(values.corner) <= 1 } }} onChange={(path, value) => setValues(v => ({ ...v, [path]: value }))} onReset={() => setValues(defaults(TILE))} />
}

export default function ControlsDemo() {
  return (
    <Specimen>
      <Row label="Numbers, a list and a colour, with a note to copy" className="flex-col items-stretch">
        <Tile />
      </Row>
      <Row label="In groups" className="flex-col items-stretch">
        <Sky />
      </Row>
      <Row label="Held by the item's rules" className="flex-col items-stretch">
        <Held />
      </Row>
    </Specimen>
  )
}
