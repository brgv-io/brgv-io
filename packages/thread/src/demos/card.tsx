import * as React from 'react'
import { Arrive, Stagger } from '@brgv/thread/ui/arrive'
import { Badge } from '@brgv/thread/ui/badge'
import { Button } from '@brgv/thread/ui/button'
import {
  Card,
  CardArrow,
  CardChevron,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardLabel,
  CardMark,
  CardPicture,
  CardTitle,
  CardValue,
} from '@brgv/thread/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@brgv/thread/ui/collapsible'
import { RadioGroup, RadioGroupItem } from '@brgv/thread/ui/radio-group'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

type Choices = Partial<ChoicesOf<'card'>>

const on = (value?: string) => value === 'on'

/** Lines of a terrain, drawn as the portfolio's worlds are: the nearest three in the tone, the rest in Line. */
function Terrain({ tone = 'var(--green)' }: { tone?: string }) {
  const lines = Array.from({ length: 9 }, (_, k) => {
    let d = ''
    for (let x = 0; x <= 320; x += 8) {
      const y = 30 + k * 10 + Math.sin(x / 38 + k * 0.7) * 14 * (1 - k / 12) + Math.sin(x / 13 + k) * 3
      d += `${x ? 'L' : 'M'}${x} ${y.toFixed(1)}`
    }
    return <path key={k} d={d} fill="none" stroke={k < 3 ? tone : 'var(--line)'} strokeOpacity={1 - k / 11} strokeWidth={1} vectorEffect="non-scaling-stroke" />
  })
  return (
    <svg viewBox="0 0 320 120" preserveAspectRatio="none" aria-hidden="true">
      {lines}
    </svg>
  )
}

const PLANS = [
  { value: 'personal', name: 'Personal', says: 'One person, every world.' },
  { value: 'studio', name: 'Studio', says: 'A team of up to ten.' },
]

export default function CardDemo({ surface = 'ground', tone = 'none', size = 'default', echo, spotlight, stack, converge }: Choices) {
  const [plan, setPlan] = React.useState('personal')
  return (
    <Specimen className="max-w-sm">
      <Row label="Every part, as chosen" className="flex-col items-stretch">
        <Card
          surface={surface}
          tone={tone === 'none' ? undefined : tone}
          size={size}
          echo={on(echo)}
          spotlight={on(spotlight)}
          stack={on(stack)}
          converge={on(converge)}
          tabIndex={0}
        >
          {tone !== 'none' && <CardMark>{tone[0]}</CardMark>}
          <CardHeader>
            <CardLabel>Inbox</CardLabel>
            <CardTitle>Rename project</CardTitle>
            <CardDescription>The new name shows everywhere the project is listed.</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button variant="outline">Cancel</Button>
            <Button>Save</Button>
          </CardFooter>
        </Card>
      </Row>

      <Row label="Rows, for a list" className="flex-col items-stretch gap-2">
        {[
          ['3 new', 'Inbox'],
          ['2 open', 'Drafts'],
          ['Today', 'Sent'],
        ].map(([label, title]) => (
          <Card key={title} layout="row" asChild>
            <a href="#card">
              <CardHeader>
                <CardLabel>{label}</CardLabel>
                <CardTitle className="text-xl">{title}</CardTitle>
              </CardHeader>
              <CardArrow />
            </a>
          </Card>
        ))}
      </Row>

      <Row label="Project" className="flex-col items-stretch">
        <Card spotlight tabIndex={0}>
          <CardPicture>
            <Terrain />
          </CardPicture>
          <CardHeader>
            <CardLabel>Portfolio</CardLabel>
            <CardTitle>Green mountain</CardTitle>
            <CardDescription>Farms on terraces, in the clouds.</CardDescription>
          </CardHeader>
          <CardFooter>
            <Badge variant="outline" tone="green">World</Badge>
            <Badge variant="secondary">2026</Badge>
          </CardFooter>
        </Card>
      </Row>

      <Row label="Stat" className="flex-col items-stretch">
        <Card>
          <CardHeader>
            <CardLabel>Visitors this week</CardLabel>
          </CardHeader>
          <CardContent className="flex items-baseline justify-between">
            <CardValue count={1284} />
            <span className="[font:var(--type-label)] tracking-(--label-tracking) text-green">+12%</span>
          </CardContent>
          <CardContent>
            <svg viewBox="0 0 300 44" preserveAspectRatio="none" className="h-11 w-full" aria-hidden="true">
              <polyline fill="none" stroke="var(--green)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" points="0,36 30,32 60,34 90,26 120,28 150,20 180,22 210,14 240,16 270,8 300,6" />
            </svg>
          </CardContent>
        </Card>
      </Row>

      <Row label="Link" className="flex-col items-stretch">
        <Card asChild echo>
          <a href="#card">
            <CardHeader>
              <CardLabel>Read</CardLabel>
              <CardTitle>How worlds are built</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between text-muted-foreground">
              Six minutes
              <CardArrow className="text-foreground" />
            </CardContent>
          </a>
        </Card>
      </Row>

      <Row label="Options" className="flex-col items-stretch">
        <RadioGroup value={plan} onValueChange={setPlan} aria-label="Plan" className="gap-2">
          {PLANS.map(p => (
            <Card key={p.value} layout="row" selected={plan === p.value} className="justify-start gap-3" asChild>
              <label htmlFor={`card-demo-${p.value}`}>
                <RadioGroupItem value={p.value} id={`card-demo-${p.value}`} />
                <CardHeader>
                  <span className="text-base font-semibold">{p.name}</span>
                  <CardDescription>{p.says}</CardDescription>
                </CardHeader>
              </label>
            </Card>
          ))}
        </RadioGroup>
      </Row>

      <Row label="Quote" className="flex-col items-stretch">
        <Card tone="red">
          <CardMark>r</CardMark>
          <CardHeader className="pr-12">
            <CardTitle className="text-[1.625rem]">Echoes mark motion, never rest.</CardTitle>
          </CardHeader>
          <CardFooter>
            <CardLabel>Design rule · 2026</CardLabel>
          </CardFooter>
        </Card>
      </Row>

      <Row label="Ink: the one that matters" className="flex-col items-stretch">
        <Card surface="ink" echo>
          <CardHeader>
            <CardLabel>Next step</CardLabel>
            <CardTitle>Publish your first world</CardTitle>
            <CardDescription>It’s ready. One tap puts it on your page.</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button>Publish</Button>
          </CardFooter>
        </Card>
      </Row>

      <Row label="A group of cards" className="flex-col items-stretch">
        <Card stack tabIndex={0}>
          <CardHeader>
            <CardLabel>Collection</CardLabel>
            <CardTitle>Twelve worlds</CardTitle>
            <CardDescription>A card that holds more cards. Point at it to fan them out.</CardDescription>
          </CardHeader>
        </Card>
      </Row>

      <Row label="Opens in place" className="flex-col items-stretch">
        <Collapsible asChild>
          <Card echo>
            <CollapsibleTrigger className="flex w-full items-center justify-between px-(--card-spacing) text-start outline-none focus-visible:underline">
              <span className="flex flex-col gap-1">
                <CardLabel>Question</CardLabel>
                <CardTitle>What is a world?</CardTitle>
              </span>
              <CardChevron />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="text-muted-foreground">
                A scene built from ground, sky and sea, each made by its own small program. The card makes room for this, with no dialog.
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      </Row>

      <Row label="Arriving, one after another" className="flex-col items-stretch gap-2">
        <Stagger when="seen">
          {[
            ['Terrain', '3'],
            ['Sky', '5'],
            ['Sea', '2'],
          ].map(([name, count]) => (
            <Arrive key={name} from="left" distance={48} colour="var(--muted-foreground)" asChild>
              <Card layout="row" size="sm">
                <span>{name}</span>
                <CardLabel>{count}</CardLabel>
              </Card>
            </Arrive>
          ))}
        </Stagger>
      </Row>

      <Row label="Converging on first sight" className="flex-col items-stretch">
        <Card converge>
          <CardHeader>
            <CardLabel>Converge</CardLabel>
            <CardTitle>Echoes close in</CardTitle>
            <CardDescription>Three outlines come from down and to the right and become its edge.</CardDescription>
          </CardHeader>
        </Card>
      </Row>
    </Specimen>
  )
}

/** One Card, its props set from the viewer's controls. */
export function Playground(props: Pick<React.ComponentProps<typeof Card>, 'size' | 'surface' | 'tone' | 'layout' | 'selected' | 'stack' | 'spotlight' | 'echo'>) {
  return (
    <Card className="w-80" {...props}>
      <CardHeader>
        <CardLabel>Inbox</CardLabel>
        <CardTitle>Three new messages</CardTitle>
        <CardDescription>Open it to read them.</CardDescription>
      </CardHeader>
    </Card>
  )
}
