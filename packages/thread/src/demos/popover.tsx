import { Button } from '@brgv/thread/ui/button'
import { Input } from '@brgv/thread/ui/input'
import { Label } from '@brgv/thread/ui/label'
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@brgv/thread/ui/popover'
import { Row, Specimen } from './specimen.tsx'

const SIDES = [
  { side: 'top', name: 'Top' },
  { side: 'right', name: 'Right' },
  { side: 'bottom', name: 'Bottom' },
  { side: 'left', name: 'Left' },
] as const

const ALIGNMENTS = [
  { align: 'start', name: 'Start' },
  { align: 'center', name: 'Centre' },
  { align: 'end', name: 'End' },
] as const

const FIELDS = [
  { id: 'popover-demo-width', name: 'Width', value: '100%' },
  { id: 'popover-demo-height', name: 'Height', value: '24px' },
]

export default function PopoverDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="A title and words">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">About this list</Button>
          </PopoverTrigger>
          <PopoverContent align="start">
            <PopoverHeader>
              <PopoverTitle>About this list</PopoverTitle>
              <PopoverDescription>It shows the items changed this week, newest first.</PopoverDescription>
            </PopoverHeader>
          </PopoverContent>
        </Popover>
      </Row>
      <Row label="With a form">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">Dimensions</Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64">
            <PopoverHeader>
              <PopoverTitle>Dimensions</PopoverTitle>
              <PopoverDescription>Set the size of the layer.</PopoverDescription>
            </PopoverHeader>
            {FIELDS.map(field => (
              <div key={field.id} className="grid grid-cols-3 items-center gap-2">
                <Label htmlFor={field.id}>{field.name}</Label>
                <Input id={field.id} defaultValue={field.value} className="col-span-2" />
              </div>
            ))}
          </PopoverContent>
        </Popover>
      </Row>
      <Row label="Each side">
        {SIDES.map(({ side, name }) => (
          <Popover key={side}>
            <PopoverTrigger asChild>
              <Button variant="outline">{name}</Button>
            </PopoverTrigger>
            <PopoverContent side={side} className="w-40">
              Asked to open on the {side}.
            </PopoverContent>
          </Popover>
        ))}
      </Row>
      <Row label="Each alignment">
        {ALIGNMENTS.map(({ align, name }) => (
          <Popover key={align}>
            <PopoverTrigger asChild>
              <Button variant="outline">{name}</Button>
            </PopoverTrigger>
            <PopoverContent align={align} className="w-40">
              Lined up with the {name.toLowerCase()} of its button.
            </PopoverContent>
          </Popover>
        ))}
      </Row>
    </Specimen>
  )
}
