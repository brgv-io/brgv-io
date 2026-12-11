'use client'
import { useState } from 'react'
import type { Step } from '@brgv/item'
import { Stepper } from '@brgv/thread/ui/stepper'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

// The stages a field of dunes is made in.
const STAGES: Step[] = [
  { value: 'blobs', title: 'Blobs', says: 'Rings of blobs, one inside another, that never cross.', controls: [] },
  { value: 'crests', title: 'Crests and troughs', says: 'Each ring rises to a crest and falls to a trough.', controls: [] },
  { value: 'dunes', title: 'Dunes', says: 'The rings as dunes of sand.', controls: [] },
]

// The steps a world is built in.
const WORLD: Step[] = [
  { value: 'brief', title: 'Brief', says: 'What the world is for.', controls: [] },
  { value: 'terrain', title: 'Terrain', says: 'The land, from the world’s own elements.', controls: [] },
  { value: 'stations', title: 'Stations', says: 'The points on the land where things stand.', controls: [] },
  { value: 'path', title: 'Path', says: 'The way between the stations.', controls: [] },
  { value: 'camera', title: 'Camera', says: 'The arrival, a shot for each station, and the ride.', controls: [] },
]

export default function StepperDemo({ size }: ChoicesOf<'stepper'>) {
  const [stage, setStage] = useState(1)
  const [step, setStep] = useState(1)
  const [built, setBuilt] = useState(1)
  return (
    <Specimen>
      <Row label="Three steps" className="flex-col items-stretch">
        <Stepper steps={STAGES} at={stage} onStep={setStage} size={size} />
      </Row>
      <Row label="Many steps, dense" className="flex-col items-stretch">
        <Stepper steps={WORLD} at={step} onStep={setStep} size={size} dense />
      </Row>
      <Row label="With steps that are not built yet" className="flex-col items-stretch">
        <Stepper steps={WORLD} at={built} onStep={setBuilt} size={size} dense soon={['stations', 'path', 'camera']} />
      </Row>
    </Specimen>
  )
}
