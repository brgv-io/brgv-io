import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, BoldIcon, ItalicIcon, Redo2Icon, SearchIcon, UnderlineIcon, Undo2Icon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from '@brgv/thread/ui/button-group'
import { Input } from '@brgv/thread/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@brgv/thread/ui/select'
import { Row, Specimen } from './specimen.tsx'

const SPANS = ['Day', 'Week', 'Month']

export default function ButtonGroupDemo({ orientation }: { orientation: 'horizontal' | 'vertical' }) {
  return (
    <Specimen>
      <Row label="Words">
        <ButtonGroup orientation={orientation} aria-label="Span">
          {SPANS.map(span => (
            <Button key={span} variant="outline">
              {span}
            </Button>
          ))}
        </ButtonGroup>
      </Row>
      <Row label="Icons">
        <ButtonGroup orientation={orientation} aria-label="Alignment">
          <Button variant="outline" size="icon" aria-label="Align left">
            <AlignLeftIcon />
          </Button>
          <Button variant="outline" size="icon" aria-label="Align centre">
            <AlignCenterIcon />
          </Button>
          <Button variant="outline" size="icon" aria-label="Align right">
            <AlignRightIcon />
          </Button>
        </ButtonGroup>
      </Row>
      <Row label="With a separator">
        <ButtonGroup orientation={orientation} aria-label="Clipboard">
          <Button variant="secondary">Copy</Button>
          {/* The separator crosses the group, so it turns the other way. */}
          <ButtonGroupSeparator orientation={orientation === 'vertical' ? 'horizontal' : 'vertical'} />
          <Button variant="secondary">Paste</Button>
        </ButtonGroup>
      </Row>
      <Row label="Groups in a group">
        <ButtonGroup orientation={orientation} aria-label="Editing">
          <ButtonGroup orientation={orientation} aria-label="History">
            <Button variant="outline" size="icon" aria-label="Undo">
              <Undo2Icon />
            </Button>
            <Button variant="outline" size="icon" aria-label="Redo">
              <Redo2Icon />
            </Button>
          </ButtonGroup>
          <ButtonGroup orientation={orientation} aria-label="Emphasis">
            <Button variant="outline" size="icon" aria-label="Bold">
              <BoldIcon />
            </Button>
            <Button variant="outline" size="icon" aria-label="Italic">
              <ItalicIcon />
            </Button>
            <Button variant="outline" size="icon" aria-label="Underline">
              <UnderlineIcon />
            </Button>
          </ButtonGroup>
        </ButtonGroup>
      </Row>
      <Row label="Joined to an input">
        <ButtonGroup orientation={orientation} aria-label="Search" className="w-full max-w-xs">
          <Input aria-label="Search for" placeholder="Search" />
          <Button variant="outline" size="icon" aria-label="Go">
            <SearchIcon />
          </Button>
        </ButtonGroup>
      </Row>
      <Row label="Words joined to a select">
        <ButtonGroup orientation={orientation} aria-label="Repeat">
          <ButtonGroupText>Every</ButtonGroupText>
          <Select defaultValue="Week">
            <SelectTrigger aria-label="Every" className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SPANS.map(span => (
                <SelectItem key={span} value={span}>
                  {span}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ButtonGroup>
      </Row>
    </Specimen>
  )
}
