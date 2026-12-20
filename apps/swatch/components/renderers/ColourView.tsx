import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { FILL } from '@/lib/scroll'

type Colour = { value: string; source: string; brand?: string; usually?: string; colourOf: string }

export function ColourView({ data }: { data: unknown }) {
  const c = data as Colour
  const rows = [
    ['Value', c.value],
    ['Source', c.brand ? `${c.source}: ${c.brand}` : c.source],
    ['For the engine', c.colourOf],
    ...(c.usually ? [['Usually paints', c.usually]] : []),
  ]
  return (
    <ScrollArea className={`h-full ${FILL}`}>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
        <div className="aspect-square w-full max-w-64 rounded-lg border" style={{ background: c.value }} />
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
          {rows.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="type-label text-muted-foreground">{term}</dt>
              <dd className="break-words type-mono">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </ScrollArea>
  )
}
