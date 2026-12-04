import { useState } from 'react'
import { Label } from '@brgv/thread/ui/label'
import { Slider } from '@brgv/thread/ui/slider'
import { Row, Specimen } from './specimen.tsx'

function Volume() {
  const [value, setValue] = useState([40])
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <Label asChild>
          <span>Volume</span>
        </Label>
        <span className="text-sm text-muted-foreground tabular-nums">{value[0]}</span>
      </div>
      <Slider aria-label="Volume" value={value} onValueChange={setValue} />
    </div>
  )
}

export default function SliderDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="One thumb">
        <Slider aria-label="One thumb" defaultValue={[40]} />
      </Row>
      <Row label="A range">
        <Slider aria-label="A range" defaultValue={[25, 75]} />
      </Row>
      <Row label="In steps of 25">
        <Slider aria-label="In steps of 25" defaultValue={[50]} step={25} />
      </Row>
      <Row label="With its value shown">
        <Volume />
      </Row>
      <Row label="Upright" className="h-40 items-stretch gap-10">
        <Slider aria-label="Upright" orientation="vertical" defaultValue={[40]} />
        <Slider aria-label="Upright range" orientation="vertical" defaultValue={[25, 75]} />
      </Row>
      <Row label="Disabled">
        <Slider aria-label="Disabled" defaultValue={[40]} disabled />
      </Row>
    </Specimen>
  )
}
