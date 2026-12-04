import { ArrowUpIcon, EyeIcon, SearchIcon } from 'lucide-react'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText, InputGroupTextarea } from '@brgv/thread/ui/input-group'
import { Row, Specimen } from './specimen.tsx'

export default function InputGroupDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="An icon in front">
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput aria-label="Search" placeholder="Search" />
        </InputGroup>
      </Row>
      <Row label="Words on both sides">
        <InputGroup>
          <InputGroupAddon>
            <InputGroupText>https://</InputGroupText>
          </InputGroupAddon>
          <InputGroupInput aria-label="Address" placeholder="example" />
          <InputGroupAddon align="inline-end">
            <InputGroupText>.com</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
      </Row>
      <Row label="A button at the end">
        <InputGroup>
          <InputGroupInput aria-label="Password" type="password" defaultValue="password" />
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" aria-label="Show password">
              <EyeIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <InputGroup>
          <InputGroupInput aria-label="Email address" placeholder="Email address" />
          <InputGroupAddon align="inline-end">
            <InputGroupButton variant="secondary">Subscribe</InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </Row>
      <Row label="Several lines, with a bar below">
        <InputGroup>
          <InputGroupTextarea aria-label="Message" placeholder="Ask anything" />
          <InputGroupAddon align="block-end">
            <InputGroupText>0 of 280</InputGroupText>
            <InputGroupButton variant="default" size="icon-xs" className="ml-auto" aria-label="Send">
              <ArrowUpIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </Row>
      <Row label="Disabled">
        <InputGroup data-disabled="true">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput aria-label="Disabled" placeholder="Search" disabled />
        </InputGroup>
      </Row>
      <Row label="Invalid">
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput aria-label="Invalid" defaultValue="not found" aria-invalid />
        </InputGroup>
      </Row>
    </Specimen>
  )
}
