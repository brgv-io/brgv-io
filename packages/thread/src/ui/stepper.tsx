import type { Step } from '@brgv/item'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@brgv/thread/ui/button'

type Props = {
  /** The steps, in order: each a value, a title, and one line on what it makes. */
  steps: readonly Step[]
  /** Which step is shown, counted from 0. */
  at: number
  /** Called with a step's place, counted from 0, when it is pressed or an arrow goes to it. */
  onStep: (index: number) => void
  /** For many steps in a narrow row: the numbers stand closer, and the step shown has its name under the row. */
  dense?: boolean
  /** How big it is. The small one is for steps inside another stepper's step, so the two never read as one. */
  size?: 'default' | 'sm'
  /** The values of the steps that cannot be gone to yet. They are the last ones, drawn dashed after the word "Next". */
  soon?: readonly string[]
}

/** The steps a thing is made in, in a short row at the left, in order: each a number and its name, joined by a short
 * line, with two small arrows beside it. The step shown is filled in blue, the one colour of state; the ones before it
 * are ticked. Where the row is narrow, as in the column beside a frame, only the step shown keeps its name and the lines
 * between the steps go, so five steps fit a phone; more wrap. Any step can be gone to by pressing it, and the arrows go
 * one step back or on. Under the row, what the step shown makes.
 *
 * With many steps (`dense`), the numbers stand closer and smaller where the row is narrow and the step shown has its
 * name under the row, before what it makes, so the numbers stay on one line whichever step is shown. The small size
 * (`size="sm"`) is for the steps of one part inside a larger step. Steps that are not built yet (`soon`) stand dashed
 * after the word "Next" and cannot be gone to. */
export function Stepper({ steps, at, onStep, dense = false, size = "default", soon = [] }: Props) {
  const step = steps[at]!
  const small = size === 'sm'
  const waits = (index: number) => soon.includes(steps[index]?.value ?? '')
  const firstSoon = steps.findIndex(s => soon.includes(s.value))
  return (
    <nav aria-label="Steps" data-slot="stepper" data-stepper data-size={size} className="@container flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <ol className={cn('flex min-w-0 flex-wrap items-center', dense ? 'gap-1 @[30rem]:gap-2' : 'gap-2')}>
          {steps.map((s, i) => (
            <li key={s.value} className="flex min-w-0 items-center gap-2">
              {i === firstSoon && <span aria-hidden="true" data-soon className="pr-1 pl-2 type-label text-muted-foreground">Next</span>}
              <button type="button" data-step={s.value} data-state={waits(i) ? 'soon' : i === at ? 'current' : i < at ? 'done' : 'ahead'} aria-current={i === at ? 'step' : undefined} disabled={waits(i)} onClick={() => onStep(i)}
                className={cn('group flex min-w-0 cursor-pointer items-center gap-2 rounded-(--control-radius) py-1 outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-default', dense ? '@[30rem]:pr-2' : 'pr-2')}>
                <span className={cn(
                  'grid shrink-0 place-items-center rounded-full border border-border type-mono text-muted-foreground group-data-[state=current]:border-selected group-data-[state=current]:bg-selected group-data-[state=current]:text-selected-foreground group-data-[state=done]:border-selected group-data-[state=done]:text-foreground group-data-[state=soon]:border-dashed group-enabled:group-hover:border-foreground',
                  small ? 'size-6' : dense ? 'size-6 @[30rem]:size-7' : 'size-7',
                )}>
                  {i < at ? <Check aria-hidden="true" className={small ? 'size-3' : 'size-3.5'} /> : i + 1}
                </span>
                <span className="sr-only">Step {i + 1} of {steps.length}: {s.title}{waits(i) ? ', not built yet' : ''}</span>
                <span aria-hidden="true" className={cn('hidden truncate text-muted-foreground group-data-[state=current]:text-foreground group-enabled:group-hover:text-foreground @[30rem]:inline', small ? 'type-caption' : 'type-label', !dense && 'group-data-[state=current]:inline')}>
                  {s.title}
                </span>
              </button>
              {i < steps.length - 1 && <span aria-hidden="true" data-state={i < at ? 'done' : 'ahead'} className={cn('hidden h-px bg-border data-[state=done]:bg-selected @[30rem]:block', small ? 'w-4' : 'w-6')} />}
            </li>
          ))}
        </ol>
        <div className="flex gap-1">
          <Button variant="outline" size={small ? 'icon-xs' : 'icon-sm'} aria-label="Back" disabled={at === 0} onClick={() => onStep(at - 1)}><ArrowLeft /></Button>
          <Button variant="outline" size={small ? 'icon-xs' : 'icon-sm'} aria-label={at < steps.length - 1 ? `Next: ${steps[at + 1]!.title}` : 'Next'} disabled={at === steps.length - 1 || waits(at + 1)} onClick={() => onStep(at + 1)}><ArrowRight /></Button>
        </div>
      </div>
      <p aria-live="polite" className="type-caption text-muted-foreground">
        {dense && <span aria-hidden="true" data-step-name className="block pb-1 type-label text-foreground @[30rem]:hidden">{step.title}</span>}
        {step.says}
      </p>
    </nav>
  )
}
