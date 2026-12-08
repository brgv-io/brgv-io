'use client'

import { useState } from 'react'
import { Loading } from '@brgv/logo/loading'

/** The brgv loader over the whole window as the page opens: brgv is typed at a terminal, the cursor blinks once, then
 * it fades and the CV is there. It is all CSS, so it plays from the first paint and needs no script to go away; once its
 * fade has ended it is also taken off the page, so its cursor stops blinking under the page as it scrolls. Reduced
 * motion skips it. */
export function Intro() {
  const [gone, setGone] = useState(false)
  if (gone) return null
  return (
    <div className="intro" aria-hidden="true" onAnimationEnd={e => e.target === e.currentTarget && setGone(true)}>
      <Loading label="Opening" />
    </div>
  )
}
