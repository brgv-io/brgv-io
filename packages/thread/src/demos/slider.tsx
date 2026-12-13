import { useState } from 'react'
import { Slider } from '@brgv/thread/ui/slider'
import { Row, Specimen } from './specimen.tsx'

function Gap() {
  const [value, setValue] = useState([24])
  return <Slider label="Gap" min={0} max={48} value={value} onValueChange={setValue} />
}

export default function SliderDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="With its name and value">
        <Gap />
      </Row>
      <Row label="In steps, marked and snapping">
        <Slider label="Size" min={8} max={64} step={8} defaultValue={[24]} />
      </Row>
      <Row label="With a unit">
        <Slider label="Speed" defaultValue={[70]} format={v => `${v}%`} />
      </Row>
      <Row label="A range">
        <Slider label="Hours" min={0} max={24} step={2} defaultValue={[8, 18]} />
      </Row>
      <Row label="Without words">
        <Slider aria-label="Without words" defaultValue={[40]} />
      </Row>
      <Row label="Upright" className="h-48 items-stretch gap-10">
        <Slider aria-label="Upright" orientation="vertical" defaultValue={[40]} />
        <Slider aria-label="Upright in steps" orientation="vertical" step={25} defaultValue={[50]} />
      </Row>
      <Row label="Disabled">
        <Slider label="Locked" defaultValue={[40]} disabled />
      </Row>
    </Specimen>
  )
}
