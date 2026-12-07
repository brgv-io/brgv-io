import { colours, gradientCss, type Gradient } from '@brgv/thread'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { FILL } from '@/lib/scroll'

type Shown = Gradient & { name: string; variable: string }

/** One gradient, drawn as its controls have it, with its variable, its CSS and its colours in order. */
export function GradientView({ data }: { data: unknown }) {
  const g = data as Shown
  const image = gradientCss(g)
  return (
    <ScrollArea className={`h-full ${FILL}`}>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
        <div role="img" aria-label={`${g.name}: ${g.stops.map(stop => stop.colour).join(' to ')}`} className="aspect-[2/1] w-full max-w-xl rounded-lg border" style={{ backgroundImage: image }} />
        <dl className="grid w-full max-w-xl grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
          <dt className="type-label text-muted-foreground">Variable</dt>
          <dd className="break-words type-mono">{g.variable}</dd>
          <dt className="type-label text-muted-foreground">CSS</dt>
          <dd className="break-words type-mono">{image}</dd>
          <dt className="type-label text-muted-foreground">Colours</dt>
          <dd className="flex flex-wrap gap-x-4 gap-y-2 type-mono">
            {g.stops.map(stop => (
              <span key={`${stop.colour} ${stop.at}`} className="inline-flex items-center gap-2">
                <span className="size-3 rounded-full border" style={{ background: colours[stop.colour].value }} />
                {stop.colour} {stop.at}%
              </span>
            ))}
          </dd>
        </dl>
      </div>
    </ScrollArea>
  )
}
