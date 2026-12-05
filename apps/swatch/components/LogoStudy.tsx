'use client'
import { useEffect, useRef, useState } from 'react'
import type { Settings } from '@brgv/logo'
import type { Attached } from '@brgv/logo/attach'
import type { Motion } from '@brgv/logo/live'
import { Logo } from '@brgv/logo/react'
import { Button } from '@brgv/thread/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@brgv/thread/ui/toggle-group'

/** Each choice of the study and the values it may take; the first is the interactive look as saved in the logo lab. */
const CHOICES = [
  { key: 'echoes', label: 'The echoes show', values: { hover: 'While the pointer is over it', grab: 'While it is grabbed', both: 'Both' } },
  { key: 'motion', label: 'Its own motion', values: { loop: 'Loops', once: 'Once, as it appears', still: 'Still' } },
  { key: 'colour', label: 'The colours follow the pointer', values: { yes: 'Yes', no: 'No' } },
  { key: 'letters', label: 'When grabbed, the other letters', values: { together: 'Move together', wave: 'Follow in a wave' } },
  { key: 'size', label: 'Size', values: { large: 'Large', header: 'In a header, 160 px' } },
  { key: 'speed', label: 'Speed', values: { 1: 'Real', 0.25: 'A quarter' } },
  { key: 'still', label: 'Motion', values: { system: 'As your system asks', less: 'Less motion' } },
] as const

type Key = (typeof CHOICES)[number]['key']
type Chosen = Record<Key, string>
const SAVED: Chosen = { echoes: 'hover', motion: 'loop', colour: 'yes', letters: 'together', size: 'large', speed: '1', still: 'system' }

const ECHOES: Record<string, Partial<Settings>> = {
  hover: { grab: false },
  grab: { grab: true, echoShow: 'held' },
  both: { grab: true, echoShow: 'always' },
}

/** A study of the live logo for the website: the interactive look from the logo lab, played by @brgv/logo. Each
 * choice can be switched; the first of each is the look as saved. It is not in the menu; it goes once the choices are made. */
export function LogoStudy() {
  const [chosen, setChosen] = useState(SAVED)
  const [round, setRound] = useState(0)
  const controls = useRef<Pick<Attached, 'wiggle'> | null>(null)
  const settings: Partial<Settings> = {
    ...ECHOES[chosen.echoes],
    ...(chosen.colour === 'no' && { colourReact: 'none' }),
    ...(chosen.letters === 'wave' && { letters: 'wave' }),
  }
  const grabbable = chosen.echoes !== 'hover'
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'r' && !e.metaKey && !e.ctrlKey && !e.altKey) setRound(r => r + 1)
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  return (
    <main id="main" tabIndex={-1} className="h-full overflow-y-auto bg-background pl-(--bar) outline-none">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
        <header>
          <h1 className="type-heading">Logo study</h1>
          <p className="type-body text-muted-foreground">
            The interactive logo for the website, played live by the logo engine. The first choice of each is the look as saved in the logo lab.
            {grabbable ? ' Grab a letter and throw it; double-click sends it home.' : ' Move the pointer over it.'}
          </p>
        </header>
        <div className="flex min-h-[44vh] items-center justify-center py-10">
          <Logo key={round} settings={settings} motion={chosen.motion as Motion} speed={Number(chosen.speed)}
            still={chosen.still === 'less' ? true : undefined} controls={controls}
            className={chosen.size === 'large' ? 'h-auto w-full max-w-[720px]' : 'h-auto w-[160px]'} />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setRound(r => r + 1)}>Play it again</Button>
          {grabbable && (
            <Button variant="outline" onClick={() => controls.current?.wiggle()}>
              Wiggle it
            </Button>
          )}
        </div>
        {CHOICES.map(({ key, label, values }) => (
          <section key={key} className="flex flex-col gap-3">
            <h2 className="[font:var(--type-label)] tracking-(--label-tracking) text-muted-foreground uppercase">{label}</h2>
            <ToggleGroup type="single" variant="outline" aria-label={label} value={chosen[key]} onValueChange={value => value && setChosen({ ...chosen, [key]: value })} className="flex-wrap">
              {Object.entries(values).map(([value, name]) => (
                <ToggleGroupItem key={value} value={value}>
                  {name}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </section>
        ))}
        <Button variant="outline" className="self-start" onClick={() => setChosen(SAVED)}>
          Back to the look as saved
        </Button>
      </div>
    </main>
  )
}
