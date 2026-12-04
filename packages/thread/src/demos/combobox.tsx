import { Combobox, ComboboxChip, ComboboxChips, ComboboxChipsInput, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxValue, useComboboxAnchor } from '@brgv/thread/ui/combobox'
import { Row, Specimen } from './specimen.tsx'

const FRUITS = ['Apple', 'Banana', 'Cherry', 'Grape', 'Orange']

function Matches() {
  return (
    <>
      <ComboboxEmpty>Nothing found.</ComboboxEmpty>
      <ComboboxList>
        {(fruit: string) => (
          <ComboboxItem key={fruit} value={fruit}>
            {fruit}
          </ComboboxItem>
        )}
      </ComboboxList>
    </>
  )
}

function Several() {
  const anchor = useComboboxAnchor()
  return (
    <Combobox multiple autoHighlight items={FRUITS} defaultValue={['Apple', 'Cherry']}>
      <ComboboxChips ref={anchor} className="w-full">
        <ComboboxValue>
          {(chosen: string[]) => (
            <>
              {chosen.map(fruit => (
                <ComboboxChip key={fruit}>{fruit}</ComboboxChip>
              ))}
              <ComboboxChipsInput aria-label="Several at once" />
            </>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <Matches />
      </ComboboxContent>
    </Combobox>
  )
}

export default function ComboboxDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Type to find one" className="flex-col items-stretch">
        <Combobox items={FRUITS}>
          <ComboboxInput aria-label="Type to find one" placeholder="Find a fruit" />
          <ComboboxContent>
            <Matches />
          </ComboboxContent>
        </Combobox>
      </Row>
      <Row label="Chosen, with a clear button" className="flex-col items-stretch">
        <Combobox items={FRUITS} defaultValue="Banana">
          <ComboboxInput aria-label="Chosen" placeholder="Find a fruit" showClear />
          <ComboboxContent>
            <Matches />
          </ComboboxContent>
        </Combobox>
      </Row>
      <Row label="Several at once" className="flex-col items-stretch">
        <Several />
      </Row>
      <Row label="Disabled" className="flex-col items-stretch">
        <Combobox items={FRUITS} disabled>
          <ComboboxInput aria-label="Disabled" placeholder="Find a fruit" disabled />
          <ComboboxContent>
            <Matches />
          </ComboboxContent>
        </Combobox>
      </Row>
      <Row label="Invalid" className="flex-col items-stretch">
        <Combobox items={FRUITS}>
          <ComboboxInput aria-label="Invalid" placeholder="Find a fruit" aria-invalid />
          <ComboboxContent>
            <Matches />
          </ComboboxContent>
        </Combobox>
      </Row>
    </Specimen>
  )
}
