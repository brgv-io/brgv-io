'use client'
import { ArrowRightIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardLabel, CardTitle } from '@brgv/thread/ui/card'
import { Cursor } from '@brgv/thread/ui/cursor'
import { Input } from '@brgv/thread/ui/input'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

/** Every choice is a prop of `Cursor`, and the whole sheet is inside it: point at the words, the buttons, the ink
 * card, the link and the field. */
export default function CursorDemo(look: ChoicesOf<'cursor'>) {
  return (
    <Cursor {...look} className="w-full">
      <Specimen className="max-w-md">
        <Row label="Move about: a dot, with its tail while it moves" className="flex-col items-stretch">
          <div className="h-40 rounded-(--control-radius) border" />
        </Row>

        <Row label="Words, a title and buttons" className="flex-col items-stretch">
          <Card>
            <CardHeader>
              <CardLabel>Project</CardLabel>
              <CardTitle>Terrain</CardTitle>
              <CardDescription>
                Studies for the brgv world, drawn from real elevation and lit by hand. Select a few words to see them in
                blue.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button>Open</Button>
              <Button variant="outline">Share</Button>
              <Button variant="outline" size="icon" aria-label="Next">
                <ArrowRightIcon />
              </Button>
            </CardFooter>
          </Card>
        </Row>

        <Row label="On white the dot turns black" className="flex-col items-stretch">
          <Card surface="ink">
            <CardHeader>
              <CardLabel>Ink</CardLabel>
              <CardTitle>The card that matters most</CardTitle>
            </CardHeader>
            <div className="mx-(--card-spacing) h-24" />
          </Card>
        </Row>

        <Row label="A link in a line" className="flex-col items-start">
          <p className="max-w-prose text-muted-foreground">
            The ring wraps a <a className="text-text-blue underline underline-offset-4" href="#cursor">link in a line</a>{' '}
            as it wraps a button.
          </p>
        </Row>

        <Row label="A field keeps the system's cursor" className="flex-col items-stretch">
          <Input placeholder="Type here" aria-label="Type here" />
        </Row>
      </Specimen>
    </Cursor>
  )
}
