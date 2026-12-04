import { AspectRatio } from '@brgv/thread/ui/aspect-ratio'
import { Row, Specimen } from './specimen.tsx'

const RATIOS = [
  { name: '16:9', ratio: 16 / 9 },
  { name: '4:3', ratio: 4 / 3 },
  { name: '1:1', ratio: 1 },
]

/** A box held at `ratio`, filled so its shape shows. */
function Box({ name, ratio }: { name: string; ratio: number }) {
  return (
    <AspectRatio ratio={ratio}>
      <div className="flex size-full items-center justify-center rounded-lg bg-muted text-sm text-muted-foreground">{name}</div>
    </AspectRatio>
  )
}

export default function AspectRatioDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Sixteen to nine" className="flex-col items-stretch">
        <Box name="16:9" ratio={16 / 9} />
      </Row>
      <Row label="Four to three">
        <div className="w-3/4">
          <Box name="4:3" ratio={4 / 3} />
        </div>
      </Row>
      <Row label="One to one">
        <div className="w-1/2">
          <Box name="1:1" ratio={1} />
        </div>
      </Row>
      <Row label="At the same width">
        <div className="grid w-full grid-cols-3 items-start gap-3">
          {RATIOS.map(box => (
            <Box key={box.name} {...box} />
          ))}
        </div>
      </Row>
    </Specimen>
  )
}
