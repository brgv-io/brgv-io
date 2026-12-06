'use client'
/* The logo, drawing a new look from a random seed every second and blending to it as Surprise me does. It starts as the
   kit's main look, the same on the server and in the first frame. It holds still while the tab is hidden, and for anyone
   whose system asks for less motion. */
import { useEffect, useState } from 'react'
import { surprise } from '@brgv/logo'
import { Logo } from '@brgv/logo/react'
import type { Settings } from '@brgv/logo'

const EVERY = 1000, BLEND = 500

export function Cycle() {
  const [settings, setSettings] = useState<Settings | undefined>()
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => { if (!document.hidden) setSettings(surprise(1 + Math.floor(Math.random() * 999999))) }, EVERY)
    return () => clearInterval(t)
  }, [])
  return <Logo look="brgv-main" settings={settings} blend={BLEND} />
}
