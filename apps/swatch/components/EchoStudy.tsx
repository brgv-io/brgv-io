'use client'
import { useEffect, useState } from 'react'
import { feel } from '@brgv/thread/lib/echo'
import { arriveAll } from '@brgv/thread/lib/wheel-arrival'
import { Button } from '@brgv/thread/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@brgv/thread/ui/dialog'
import { ToggleGroup, ToggleGroupItem } from '@brgv/thread/ui/toggle-group'

/** Each choice of the study and the values it may take. `OWN` holds the design system's own. */
const CHOICES = [
  { key: 'slow', label: 'Speed', values: { 1: 'Real', 4: 'A quarter', 10: 'A tenth' } },
  { key: 'count', label: 'Echoes', values: { 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five' } },
  { key: 'stretch', label: 'Apart while it travels', values: { 1: 'One step', 1.6: '1.6 steps', 2.4: '2.4 steps' } },
  { key: 'settle', label: 'Merged by', values: { 600: '600 ms', 900: '900 ms', 1400: '1400 ms' } },
  { key: 'depth', label: 'Further back', values: { 0: 'The same line', 1: 'Thinner', 2: 'Thinner and softer' } },
] as const

type Key = (typeof CHOICES)[number]['key']
const OWN: Record<Key, number> = { slow: 1, count: 3, stretch: 1.6, settle: 900, depth: 2 }
const DEPTHS = [{ taper: 0, blur: 0 }, { taper: 0.5, blur: 0 }, { taper: 0.5, blur: 1 }]

/** Hands the choices to thread's echoes (`lib/echo.ts`), which every arrival reads as it starts. */
function apply(chosen: Record<Key, number>) {
  Object.assign(feel, { slow: chosen.slow, count: chosen.count, stretch: chosen.stretch }, DEPTHS[chosen.depth])
  if (chosen.settle === OWN.settle) document.documentElement.style.removeProperty('--time-settle')
  else document.documentElement.style.setProperty('--time-settle', `${chosen.settle}ms`)
}

/** Plays the menu's arrival again on the real menu: every layer it shows, or its first level if it is closed. */
function replay() {
  const nav = document.querySelector<HTMLElement>('nav')
  if (!nav) return
  if (nav.hasAttribute('data-open')) return arriveAll(nav)
  const bar = nav.querySelector('[data-layer="0"]')
  ;(bar?.querySelector<HTMLElement>('li[data-rest] button') ?? bar?.querySelector<HTMLElement>('button'))?.click()
}

/** A study of the echoes a layer trails as it arrives, on the real wheel menu and a real dialog: each choice can be
 * switched and the arrival played again. It is not in the menu; it is taken away once the choices are made. */
export function EchoStudy() {
  const [chosen, setChosen] = useState(OWN)
  const choose = (key: Key, value: number) => {
    const next = { ...chosen, [key]: value }
    setChosen(next)
    apply(next)
    // After the press that chose it, which closes the menu.
    requestAnimationFrame(replay)
  }
  useEffect(() => () => apply(OWN), [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'r' && !e.metaKey && !e.ctrlKey && !e.altKey) replay()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  return (
    <main id="main" tabIndex={-1} className="h-full overflow-y-auto bg-background pl-(--bar) outline-none">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
        <header>
          <h1 className="type-heading">Echo study</h1>
          <p className="type-body text-muted-foreground">
            A layer arrives trailing echoes: outlines of its shape, on the side it comes from, which catch up and merge into it. In the menu the shape is the lens. Open the menu yourself, or play
            it again from here.
          </p>
        </header>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => requestAnimationFrame(replay)}>Play the menu again</Button>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Open a dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>It rises into place</DialogTitle>
                <DialogDescription>Its echoes trail under it and merge as it stops.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button>Close</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        {CHOICES.map(({ key, label, values }) => (
          <section key={key} className="flex flex-col gap-3">
            <h2 className="[font:var(--type-label)] tracking-(--label-tracking) text-muted-foreground uppercase">{label}</h2>
            <ToggleGroup type="single" variant="outline" aria-label={label} value={String(chosen[key])} onValueChange={value => value && choose(key, Number(value))} className="flex-wrap">
              {Object.entries(values).map(([value, name]) => (
                <ToggleGroupItem key={value} value={value}>
                  {name}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </section>
        ))}
        <Button variant="outline" className="self-start" onClick={() => (setChosen(OWN), apply(OWN))}>
          Reset
        </Button>
      </div>
    </main>
  )
}
