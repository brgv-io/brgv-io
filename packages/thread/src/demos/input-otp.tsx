import { useState } from 'react'
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@brgv/thread/ui/input-otp'
import { Row, Specimen } from './specimen.tsx'

/** A code of `length` characters starting at `filled`, in groups of `split`. */
function Code({ label, length, filled = '', split = length, ...state }: { label: string; length: number; filled?: string; split?: number; disabled?: boolean; 'aria-invalid'?: boolean }) {
  const [value, setValue] = useState(filled)
  const starts = Array.from({ length: Math.ceil(length / split) }, (_, group) => group * split)
  return (
    <InputOTP maxLength={length} value={value} onChange={setValue} aria-label={label} {...state}>
      {starts.map(start => (
        <div key={start} className="contents">
          {start > 0 && <InputOTPSeparator />}
          <InputOTPGroup>
            {Array.from({ length: Math.min(split, length - start) }, (_, i) => (
              <InputOTPSlot key={start + i} index={start + i} aria-invalid={state['aria-invalid']} />
            ))}
          </InputOTPGroup>
        </div>
      ))}
    </InputOTP>
  )
}

export default function InputOtpDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Empty">
        <Code label="Empty" length={6} />
      </Row>
      <Row label="Half filled">
        <Code label="Half filled" length={6} filled="123" />
      </Row>
      <Row label="In two halves">
        <Code label="In two halves" length={6} filled="123456" split={3} />
      </Row>
      <Row label="Disabled">
        <Code label="Disabled" length={4} filled="12" disabled />
      </Row>
      <Row label="Invalid">
        <Code label="Invalid" length={4} filled="1234" aria-invalid />
      </Row>
    </Specimen>
  )
}
