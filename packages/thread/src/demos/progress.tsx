import { Progress } from '@brgv/thread/ui/progress'
import { Row, Specimen } from './specimen.tsx'

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <Progress value={value} aria-label={label} />
      <span className="w-10 shrink-0 text-right text-sm text-muted-foreground tabular-nums">{value}%</span>
    </div>
  )
}

export default function ProgressDemo({ value }: { value: number }) {
  return (
    <Specimen className="max-w-md">
      <Row label="At the chosen value" className="flex-col items-stretch">
        <Bar value={value} label="Chosen value" />
      </Row>
      <Row label="Empty, a quarter, full" className="flex-col items-stretch">
        <Bar value={0} label="Empty" />
        <Bar value={25} label="A quarter" />
        <Bar value={100} label="Full" />
      </Row>
      <Row label="No value yet" className="flex-col items-stretch">
        <div className="flex items-center gap-3">
          <Progress value={null} aria-label="Waiting to start" />
          <span className="w-10 shrink-0 text-right text-sm text-muted-foreground">Wait</span>
        </div>
      </Row>
      <Row label="Under its words" className="flex-col items-stretch">
        <div className="flex flex-col gap-2">
          <div className="flex justify-between gap-3 text-sm">
            <span id="progress-demo-upload">Uploading 3 files</span>
            <span className="text-muted-foreground tabular-nums">{value}%</span>
          </div>
          <Progress value={value} aria-labelledby="progress-demo-upload" />
        </div>
      </Row>
    </Specimen>
  )
}
