import type { Step } from '@brgv/item'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'

/** The steps an item is made in, in a short row at the left, in order: each a number and its name, joined by a short line, with
 * two small arrows beside it. The step shown is
 * filled in blue, the one colour of state; the ones before it are ticked. Where the row is narrow, as in the column beside
 * the frame, only the step shown keeps its name and the lines between the steps go, so five steps fit a phone; more wrap. Any step can be gone to by pressing it, and
 * the arrows go one step back or on. Under the row, what the step shown makes. */
export function Stepper({ steps, at, onStep }: { steps: readonly Step[]; at: number; onStep: (index: number) => void }) {
  const step = steps[at]!
  return (
    <nav aria-label="Steps" data-stepper className="@container flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ol className="flex min-w-0 flex-wrap items-center gap-2">
        {steps.map((s, i) => (
          <li key={s.value} className="flex min-w-0 items-center gap-2">
            <button type="button" data-step={s.value} data-state={i === at ? 'current' : i < at ? 'done' : 'ahead'} aria-current={i === at ? 'step' : undefined} onClick={() => onStep(i)}
              className="group flex min-w-0 cursor-pointer items-center gap-2 rounded-(--control-radius) py-1 pr-2 outline-none focus-visible:ring-1 focus-visible:ring-ring">
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-border type-mono text-muted-foreground group-hover:border-foreground group-data-[state=current]:border-selected group-data-[state=current]:bg-selected group-data-[state=current]:text-selected-foreground group-data-[state=done]:border-selected group-data-[state=done]:text-foreground">
                {i < at ? <Check aria-hidden="true" className="size-3.5" /> : i + 1}
              </span>
              <span className="sr-only">Step {i + 1} of {steps.length}: {s.title}</span>
              <span aria-hidden="true" className="hidden truncate type-label text-muted-foreground group-hover:text-foreground group-data-[state=current]:inline group-data-[state=current]:text-foreground @[30rem]:inline">
                {s.title}
              </span>
            </button>
            {i < steps.length - 1 && <span aria-hidden="true" data-state={i < at ? 'done' : 'ahead'} className="hidden h-px w-6 bg-border data-[state=done]:bg-selected @[30rem]:block" />}
          </li>
        ))}
      </ol>
        <div className="flex gap-1">
          <Button variant="outline" size="icon-sm" aria-label="Back" disabled={at === 0} onClick={() => onStep(at - 1)}><ArrowLeft /></Button>
          <Button variant="outline" size="icon-sm" aria-label={at < steps.length - 1 ? `Next: ${steps[at + 1]!.title}` : 'Next'} disabled={at === steps.length - 1} onClick={() => onStep(at + 1)}><ArrowRight /></Button>
        </div>
      </div>
      <p aria-live="polite" className="type-caption text-muted-foreground">{step.says}</p>
    </nav>
  )
}
