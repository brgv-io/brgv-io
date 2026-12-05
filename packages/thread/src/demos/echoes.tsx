'use client'
import { useLayoutEffect } from 'react'
import { feel } from '@brgv/thread/lib/echo'

/** The colours a motion demo offers for the echoes. Its own is left to the shape: its border's, or the quiet grey. */
export const COLOURS = { 'its own': undefined, grey: 'var(--muted-foreground)', white: 'var(--foreground)', blue: 'var(--selected)' } as const

/** How many times slower each speed plays. */
export const SLOWER = { full: 1, 'a quarter': 4, 'a tenth': 10 } as const

/** Slows the design system's motion down while it is on the page (`feel.slow`), for looking closely. It stands
 * before what moves, so that it is in force when that first plays. */
export function Slowed({ by }: { by: number }) {
  useLayoutEffect(() => {
    feel.slow = by
    return () => {
      feel.slow = 1
    }
  }, [by])
  return null
}
