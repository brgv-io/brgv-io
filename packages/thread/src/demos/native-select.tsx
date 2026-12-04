import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from '@brgv/thread/ui/native-select'
import { Row, Specimen } from './specimen.tsx'

function Choices(props: { 'aria-label': string; defaultValue?: string; disabled?: boolean; 'aria-invalid'?: boolean }) {
  return (
    <NativeSelect className="w-48" {...props}>
      <NativeSelectOption value="">Choose one</NativeSelectOption>
      <NativeSelectOptGroup label="Fruit">
        <NativeSelectOption value="apple">Apple</NativeSelectOption>
        <NativeSelectOption value="banana">Banana</NativeSelectOption>
      </NativeSelectOptGroup>
      <NativeSelectOptGroup label="Vegetables">
        <NativeSelectOption value="carrot">Carrot</NativeSelectOption>
      </NativeSelectOptGroup>
    </NativeSelect>
  )
}

/** The browser's own select: the list it opens is the phone's or the computer's, not ours. */
export default function NativeSelectDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Nothing chosen">
        <Choices aria-label="Nothing chosen" />
      </Row>
      <Row label="Chosen">
        <Choices aria-label="Chosen" defaultValue="banana" />
      </Row>
      <Row label="Disabled">
        <Choices aria-label="Disabled" defaultValue="banana" disabled />
      </Row>
      <Row label="Invalid">
        <Choices aria-label="Invalid" aria-invalid />
      </Row>
    </Specimen>
  )
}
