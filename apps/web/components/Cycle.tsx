'use client'
/* The logo, blending to a new look from a random seed every EVERY ms, as Surprise me does. It starts as the kit's main
   look, the same on the server and in the first frame. It holds still while the tab is hidden, and for anyone whose
   system asks for less motion.

   The timing, from measuring it (Chrome and WebKit, Retina, 1280 px wide):
   - BLEND: 600 ms still reads as a reshape, not a cut, once nothing else moves during it: 36 frames in WebKit, and
     19 to 26 on the heaviest looks (glow, colour split). Shorter starts to look like a jump.
   - REST: the look then holds still for 900 ms, about the least for it to land as a look of its own; 1.5 s in all,
     40 looks a minute. Each look's own motion lasts 4.4 to 6.2 s, and the commonest starts by pulling the echoes in,
     so playing it would hide the look it just blended to; the cycle is the motion. Holding still also costs nothing:
     nothing is redrawn until the next blend.
   - Blur ("out of focus") is drawn by SVG filters that WebKit (Safari) paints on the CPU, so its cost follows the
     pixels painted: about 100 ms a frame with the logo 1055 px wide, when a blend into or out of one showed 6
     frames; at 528 px (globals.css) it keeps up. The page times its own blends, and where one still runs slow it
     stops choosing blurred looks. */
import { useEffect, useState } from 'react'
import { surprise } from '@brgv/logo'
import { Logo } from '@brgv/logo/react'
import type { Settings } from '@brgv/logo'

const BLEND = 600, REST = 900, EVERY = BLEND + REST
const SLOW = 25   // ms: a blend whose typical frame takes longer than this runs below 40 frames a second

export function Cycle() {
  const [settings, setSettings] = useState<Settings | undefined>()
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let light = false, raf = 0, first = true
    const pick = () => {
      for (;;) {
        const look = surprise(1 + Math.floor(Math.random() * 999999))
        if (!light || look.blur === 0) return look
      }
    }
    // Times the frames of one blend; a slow one means this browser should leave blur out from now on. Not the first:
    // it leaves the kit's main look, with blur, glow and colour split at once, the heaviest the page ever blends.
    const watch = () => {
      const gaps: number[] = [], end = performance.now() + BLEND; let last = 0
      const frame = (now: number) => {
        if (last) gaps.push(now - last); last = now
        if (now < end) { raf = requestAnimationFrame(frame); return }
        gaps.sort((a, b) => a - b)
        if (gaps.length && gaps[gaps.length >> 1] > SLOW) light = true
      }
      raf = requestAnimationFrame(frame)
    }
    const t = setInterval(() => {
      if (document.hidden) return
      setSettings(pick())
      if (first) first = false
      else if (!light) watch()
    }, EVERY)
    return () => { clearInterval(t); cancelAnimationFrame(raf) }
  }, [])
  return <Logo look="brgv-main" settings={settings} blend={BLEND} motion="still" />
}
