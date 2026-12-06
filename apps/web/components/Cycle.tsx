'use client'
/* The logo, blending to a new look from a random seed every EVERY ms, as Surprise me does. It starts as the kit's main
   look, the same on the server and in the first frame. It holds still while the tab is hidden, and for anyone whose
   system asks for less motion.

   The timing, from measuring it (Chrome and WebKit, Retina, 1280 px wide):
   - BLEND: a whole-logo reshape reads as a change, not a cut, from about 700 ms; 500 ms looked like a jump.
   - REST: the look then holds still long enough to be seen whole. Each look's own motion lasts 4.4 to 6.2 s and
     the commonest starts by pulling the echoes in, so playing it would hide the look it just blended to; the cycle is
     the motion. Holding still also costs nothing: nothing is redrawn until the next blend.
   - Blur ("out of focus") is drawn by SVG filters that WebKit (Safari) paints on the CPU, about 100 ms a frame at
     this size, so a blend into or out of one showed 6 frames. The page times its own blends, and where one runs
     slow it stops choosing blurred looks. */
import { useEffect, useState } from 'react'
import { surprise } from '@brgv/logo'
import { Logo } from '@brgv/logo/react'
import type { Settings } from '@brgv/logo'

const BLEND = 800, REST = 1600, EVERY = BLEND + REST
const SLOW = 25   // ms: a blend whose typical frame takes longer than this runs below 40 frames a second

export function Cycle() {
  const [settings, setSettings] = useState<Settings | undefined>()
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let light = false, raf = 0
    const pick = () => {
      for (;;) {
        const look = surprise(1 + Math.floor(Math.random() * 999999))
        if (!light || look.blur === 0) return look
      }
    }
    // Times the frames of one blend; a slow one means this browser should leave blur out from now on.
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
      if (!light) watch()
    }, EVERY)
    return () => { clearInterval(t); cancelAnimationFrame(raf) }
  }, [])
  return <Logo look="brgv-main" settings={settings} blend={BLEND} motion="still" />
}
