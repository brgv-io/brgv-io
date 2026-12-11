'use client'
import { useState, type ReactNode } from 'react'
import type { Field, Step } from '@brgv/item'
import { Button } from '@brgv/thread/ui/button'
import { Controls } from '@brgv/thread/ui/controls'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { Stepper } from '@brgv/thread/ui/stepper'
import { Workbench } from '@brgv/thread/ui/workbench'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

const FIELDS: Field[] = [
  { path: 'size', title: 'Size (m)', says: 'How long each side is.', type: 'number', min: 1, max: 8, step: 0.5, default: 4 },
  { path: 'corner', title: 'Corner (m)', says: 'How round its corners are.', type: 'number', min: 0, max: 2, step: 0.1, default: 0.4 },
]
const DEFAULTS = Object.fromEntries(FIELDS.map(field => [field.path, field.default]))

const STEPS: Step[] = [
  { value: 'shape', title: 'Shape', says: 'How big the tile is, and how round.', controls: ['size', 'corner'] },
  { value: 'edge', title: 'Edge', says: 'What its edge is lit with.', controls: [] },
]

/** What is looked at: a tile drawn from the values, so the frame always shows what the controls say. */
function Tile({ values }: { values: Record<string, unknown> }) {
  const side = Number(values.size) * 12
  return (
    <div className="grid size-full place-items-center">
      <svg aria-label={`A tile ${values.size} m wide`} role="img" width={side} height={side} viewBox={`0 0 ${side} ${side}`} className="stroke-foreground">
        <rect x="1" y="1" width={side - 2} height={side - 2} rx={Number(values.corner) * 12} fill="none" strokeWidth="2" />
      </svg>
    </div>
  )
}

/** A page is as wide as a screen and a row here is not, so each is drawn at twice the row's size and shown at half:
 * the whole page, seen from further off. */
function Far({ children }: { children: ReactNode }) {
  return (
    <div className="aspect-4/3 w-full overflow-hidden rounded-xl border">
      <ScrollArea className="h-2/1 w-2/1 origin-top-left scale-50">{children}</ScrollArea>
    </div>
  )
}

function Page({ side, lead }: { side: ChoicesOf<'workbench'>['side']; lead?: boolean }) {
  const [values, setValues] = useState<Record<string, unknown>>(DEFAULTS)
  const [at, setAt] = useState(0)
  return (
    <Far>
      <Workbench
        side={side}
        name={lead ? undefined : 'Tile'}
        says={lead ? undefined : 'A square of the path, lit at its edge.'}
        lead={lead && <Stepper steps={STEPS} at={at} onStep={setAt} />}
        tools={<Button variant="outline">Play</Button>}
        controls={<Controls label="Tile controls" fields={FIELDS} values={values} onChange={(path, value) => setValues(v => ({ ...v, [path]: value }))} onReset={() => setValues(DEFAULTS)} />}
      >
        <Tile values={values} />
      </Workbench>
    </Far>
  )
}

export default function WorkbenchDemo({ side }: ChoicesOf<'workbench'>) {
  return (
    <Specimen className="max-w-none">
      <Row label="With controls, and tools under the frame">
        <Page side={side} />
      </Row>
      <Row label="With steps leading the column, in place of a name">
        <Page side={side} lead />
      </Row>
      <Row label="Without controls">
        <Far>
          <Workbench side={side} name="Tile" says="A square of the path, lit at its edge.">
            <Tile values={DEFAULTS} />
          </Workbench>
        </Far>
      </Row>
    </Specimen>
  )
}
