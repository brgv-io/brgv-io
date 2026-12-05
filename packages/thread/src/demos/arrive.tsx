'use client'
import { useState, type ReactNode } from 'react'
import { Arrive, Stagger } from '@brgv/thread/ui/arrive'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import type { ChoicesOf } from '../components.ts'
import { COLOURS, SLOWER, Slowed } from './echoes.tsx'
import { Row, Specimen } from './specimen.tsx'

// What each choice gives the prop; nothing where the brand's own is kept.
const EASES = { out: undefined, 'in and out': '--ease-in-out', even: 'linear' }
const FADES = { 'as built': undefined, on: true, off: false }

const STEPS = [
  { name: 'Read', says: 'The brief, and what is already there.' },
  { name: 'Build', says: 'The smallest thing that answers it.' },
  { name: 'Check', says: 'On a real screen, by hand.' },
]

/** Shows what it holds from the start again at each press: an arrival plays once, when a thing appears. */
function Replay({ children }: { children: ReactNode }) {
  const [plays, setPlays] = useState(0)
  return (
    <div className="flex w-full flex-col items-start gap-4">
      <Button variant="outline" onClick={() => setPlays(plays + 1)}>
        Play again
      </Button>
      <div key={plays} className="flex w-full flex-col gap-3">
        {children}
      </div>
    </div>
  )
}

/** Every choice is a prop of `Arrive`, but the stagger's gap, which is `Stagger`'s, and the speed, which is the
 * page's. A change plays everything again, as it is an arrival's start that reads them. */
export default function ArriveDemo({ ease, fade, colour, gap, speed, ...choices }: ChoicesOf<'arrive'>) {
  const arrival = { ...choices, ease: EASES[ease], fade: FADES[fade], colour: COLOURS[colour] }
  return (
    <>
      <Slowed by={SLOWER[speed]} />
      <Specimen key={JSON.stringify([arrival, gap, speed])} className="max-w-sm">
        <Row label="When it appears">
          <Replay>
            <Arrive {...arrival} asChild>
              <Card size="sm">
                <CardHeader>
                  <CardTitle>It travels into place</CardTitle>
                  <CardDescription>Its echoes trail on the side it comes from and merge as it stops.</CardDescription>
                </CardHeader>
              </Card>
            </Arrive>
          </Replay>
        </Row>
        <Row label="One after another">
          <Replay>
            <Stagger gap={gap}>
              {STEPS.map(step => (
                <Arrive key={step.name} {...arrival} asChild>
                  <Card size="sm">
                    <CardHeader>
                      <CardTitle>{step.name}</CardTitle>
                      <CardDescription>{step.says}</CardDescription>
                    </CardHeader>
                  </Card>
                </Arrive>
              ))}
            </Stagger>
          </Replay>
        </Row>
        <Row label="When it first scrolls into view">
          <Replay>
            <div role="group" aria-label="A box that scrolls" tabIndex={0} className="h-56 w-full overflow-y-auto rounded-(--control-radius) border p-4">
              <p className="h-64 text-sm text-muted-foreground">Scroll down. The card below arrives when it first comes into view.</p>
              <Arrive {...arrival} when="seen" asChild>
                <Card size="sm">
                  <CardHeader>
                    <CardTitle>It waited for you</CardTitle>
                    <CardDescription>It arrives once. Scroll away and back, and it is simply there.</CardDescription>
                  </CardHeader>
                </Card>
              </Arrive>
            </div>
          </Replay>
        </Row>
      </Specimen>
    </>
  )
}
