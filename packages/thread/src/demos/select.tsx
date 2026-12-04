import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from '@brgv/thread/ui/select'
import { Row, Specimen } from './specimen.tsx'

const FRUITS = ['Apple', 'Banana', 'Cherry']
const VEGETABLES = ['Carrot', 'Leek']

function Choices({ label, ...props }: { label: string; defaultValue?: string; disabled?: boolean; invalid?: boolean }) {
  const { invalid, ...select } = props
  return (
    <Select {...select}>
      <SelectTrigger aria-label={label} aria-invalid={invalid} className="w-48">
        <SelectValue placeholder="Choose one" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Fruit</SelectLabel>
          {FRUITS.map(fruit => (
            <SelectItem key={fruit} value={fruit}>
              {fruit}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectLabel>Vegetables</SelectLabel>
          {VEGETABLES.map(vegetable => (
            <SelectItem key={vegetable} value={vegetable} disabled={vegetable === 'Leek'}>
              {vegetable}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

export default function SelectDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Nothing chosen">
        <Choices label="Nothing chosen" />
      </Row>
      <Row label="Chosen">
        <Choices label="Chosen" defaultValue="Banana" />
      </Row>
      <Row label="Disabled">
        <Choices label="Disabled" defaultValue="Banana" disabled />
      </Row>
      <Row label="Invalid">
        <Choices label="Invalid" invalid />
      </Row>
    </Specimen>
  )
}
