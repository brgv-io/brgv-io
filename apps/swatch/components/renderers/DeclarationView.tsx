'use client'
import { Braces, Clock, MemoryStick, PenLine, Radio, Repeat, ShieldCheck, Workflow } from 'lucide-react'
import type { Declaration } from '@brgv/cli'
import { Badge } from '@brgv/thread/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Files, Panel, Prompt, Raw, Sheet, Tile, Tiles } from '@/components/sheet'
import { memory } from './CommandView'

const firstSentence = (text: string) => text.split(/(?<=\.)\s+/)[0]

/** The garden's declaration (D-028), as the gate loads it: what it is in tiles, the line the gate runs each function
 * by, a card for each function with what it promises, then the declaration itself, word for word. */
export function DeclarationView({ data }: { data: unknown }) {
  const declared = data as Declaration
  return (
    <Sheet label="The declaration">
      <Tiles>
        <Tile icon={Braces} term="Garden" value={<span className="type-mono">{declared.garden} {declared.version}</span>} />
        <Tile icon={Workflow} term="Functions" value={declared.functions.length} />
        <Tile icon={Radio} term="Events" value={declared.events.length || 'None yet'} />
      </Tiles>
      <Panel icon={Workflow} title="How the gate runs each one" says="Every argument in one JSON object.">
        <Prompt lines={[{ label: 'By the gate', line: declared.call }]} />
      </Panel>
      <div className="grid gap-3 @2xl:grid-cols-2">
        {declared.functions.map(f => (
          <Card key={f.name} size="sm" data-function={f.name}>
            <CardHeader>
              <CardTitle className="type-mono text-sm text-foreground">brgv {f.command.join(' ')}</CardTitle>
              <CardDescription className="type-caption">{firstSentence(f.description)}</CardDescription>
              <CardAction><Badge variant="outline" className="type-mono">{f.name}</Badge></CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1">
                <Badge variant={f.safeToRepeat ? 'secondary' : 'destructive'}><Repeat aria-hidden data-icon="inline-start" />{f.safeToRepeat ? 'Safe to repeat' : 'Not safe to repeat'}</Badge>
                <Badge variant="secondary"><ShieldCheck aria-hidden data-icon="inline-start" />{f.level}</Badge>
                <Badge variant="secondary"><MemoryStick aria-hidden data-icon="inline-start" />{memory(f.needs.memoryMb)}</Badge>
                <Badge variant="secondary"><Clock aria-hidden data-icon="inline-start" />about {f.needs.seconds} s</Badge>
                {f.writes.length === 0 && <Badge variant="outline"><PenLine aria-hidden data-icon="inline-start" />writes nothing</Badge>}
              </div>
              {f.writes.length > 0 && <Files paths={f.writes} />}
            </CardContent>
          </Card>
        ))}
      </div>
      <Raw title="As JSON, word for word" text={JSON.stringify(declared, null, 2)} name="declaration" />
    </Sheet>
  )
}
