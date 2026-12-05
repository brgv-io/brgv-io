'use client'
import { useMemo } from 'react'
import { RING_SHOWN, activeOf, buildRing, shownRing, trialsOf, type ShownRing } from '@brgv/cards'
import { CardView } from './CardView'

/** A ring, a platform, drawn as the path it is: one lane closed round, leaning into its circle, ridden by its own camera,
 * with its tiles, gap, banking and camera as the viewer tries them, and its active state. A ring that breaks a rule
 * shows its reasons. The active state is applied to the tiles as they are, so changing it eases the tiles there
 * instead of rebuilding them. */
export function RingView({ data }: { data: unknown }) {
  const shown = shownRing(data as ShownRing, data as ShownRing)
  const { active: _a, activeTile: _t, range: _r, rise: _h, activeSwatch: _s, glow: _g, ...rest } = shown
  const key = JSON.stringify(rest)
  const made = useMemo(() => {
    const shown = JSON.parse(key) as ShownRing
    return buildRing({ kind: shown.kind, around: shown.around }, trialsOf({ ...shownRing(shown), ...shown }))
  }, [key])
  const active = activeOf(shown)
  return <CardView data={{ view: shown.view ?? RING_SHOWN.view, draw: 'tiles', effect: 'none' }} made={made} active={active} />
}
