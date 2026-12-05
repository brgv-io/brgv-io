import { CheckIcon } from 'lucide-react'
import { Checkbox } from '@brgv/thread/ui/checkbox'
import { Tabs, TabsList, TabsTrigger } from '@brgv/thread/ui/tabs'
import { Compare, BEFORE, Sheet } from './compare.tsx'

const field = 'flex h-(--control-height) w-full max-w-60 items-center rounded-(--control-radius) border px-(--control-padding) text-sm'

export default function BlueIsState() {
  return (
    <Sheet>
      <Compare
        label="Focus"
        before={
          <div data-sample="focus" className={field} style={{ borderColor: BEFORE.ring, boxShadow: `0 0 0 3px color-mix(in oklch, ${BEFORE.ring} 50%, transparent)` }}>
            Focused field
          </div>
        }
        after={
          <div data-sample="focus" className={`${field} border-ring ring-1 ring-ring`}>
            Focused field
          </div>
        }
      />
      <Compare
        label="Chosen"
        before={
          <>
            <span className="grid size-4 place-items-center rounded-[4px]" style={{ background: BEFORE.primary, color: BEFORE.primaryForeground }}>
              <CheckIcon className="size-3.5" />
            </span>
            <span className="inline-flex h-(--control-height) items-center rounded-(--control-radius) bg-muted p-[3px] text-sm font-medium">
              <span className="rounded-[calc(var(--control-radius)_-_3px)] border px-3 py-1.5" style={{ background: BEFORE.input, borderColor: BEFORE.input }}>
                Preview
              </span>
              <span className="px-3 text-foreground/60">Code</span>
            </span>
          </>
        }
        after={
          <>
            <Checkbox defaultChecked aria-label="Chosen" />
            <Tabs defaultValue="preview">
              <TabsList>
                <TabsTrigger value="preview">Preview</TabsTrigger>
                <TabsTrigger value="code">Code</TabsTrigger>
              </TabsList>
            </Tabs>
          </>
        }
      />
    </Sheet>
  )
}
