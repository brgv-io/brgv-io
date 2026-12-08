import type { CSSProperties } from 'react'
import { Loading } from '@brgv/logo/loading'
import { TYPED_MS } from '@brgv/logo/typing'

/** The brgv loader over the whole window as the page opens: brgv is typed at a terminal, the cursor blinks once, then
 * it fades and the CV is there. It is all CSS, so it plays from the first paint and needs no script to go away.
 * It waits for the loader's own typing (TYPED_MS), so a change to the typing moves the fade with it. Reduced motion
 * skips it. */
export function Intro() {
  return (
    <div className="intro" aria-hidden="true" style={{ '--typed': `${TYPED_MS}ms` } as CSSProperties}>
      <Loading label="Opening" />
    </div>
  )
}
