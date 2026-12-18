/* The family controls, the same on every element's page (W-039): which family the element is seen in, and what can be
   set on that family. */
import { Controls } from '@brgv/thread/ui/controls'
import type { useFamily } from '../kit/family.ts'

export function FamilyControls({ name, family }: { name: string; family: ReturnType<typeof useFamily> }) {
  return (
    <section aria-labelledby="element-family" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="element-family" className="type-label text-muted-foreground uppercase">Look</h2>
        <p className="type-caption text-muted-foreground">{family.says}</p>
      </div>
      <Controls label={`${name}’s family`} fields={family.fields} values={{ ...family.values }} onChange={family.change} onReset={family.reset} />
    </section>
  )
}
