'use client'
import type { Declaration } from '@brgv/cli'
import { needsText } from '@brgv/cli/text'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@brgv/thread/ui/table'
import { FILL } from '@/lib/scroll'
import { Wide } from './CommandView'

/** The garden's declaration (D-028), as the gate loads it: a table of its functions and what each promises, then the
 * declaration itself, word for word. */
export function DeclarationView({ data }: { data: unknown }) {
  const declared = data as Declaration
  return (
    <ScrollArea className={`h-full ${FILL}`}>
      <div className="flex flex-1 flex-col gap-8 p-4 lg:p-12">
        <header className="flex flex-col gap-2">
          <p className="type-label text-muted-foreground">{declared.garden} {declared.version}</p>
          <p className="type-body">
            {declared.functions.length} functions, {declared.events.length ? `${declared.events.length} events` : 'no events yet'}. The gate runs each one as{' '}
            <span className="type-mono wrap-anywhere">{declared.call}</span>.
          </p>
        </header>
        <Table>
          <TableCaption className="sr-only">The functions the garden declares</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Function</TableHead>
              <TableHead>Safe to repeat</TableHead>
              <TableHead>Level</TableHead>
              <TableHead>Needs</TableHead>
              <TableHead>Writes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {declared.functions.map(f => (
              <TableRow key={f.name} data-function={f.name}>
                <TableCell className="type-mono">{f.name}</TableCell>
                <TableCell>{f.safeToRepeat ? 'yes' : 'no'}</TableCell>
                <TableCell>{f.level}</TableCell>
                <TableCell className="whitespace-normal">{needsText(f.needs)}</TableCell>
                <TableCell className="type-mono whitespace-normal wrap-anywhere">{f.writes.length ? f.writes.join(', ') : '–'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <section aria-label="The declaration" className="flex flex-col gap-3 border-t pt-6">
          <h3 className="type-label text-muted-foreground">As JSON, word for word</h3>
          <Wide>
            <pre data-declaration className="type-mono text-sm leading-relaxed whitespace-pre text-foreground">{JSON.stringify(declared, null, 2)}</pre>
          </Wide>
        </section>
      </div>
    </ScrollArea>
  )
}
