import { Loading } from '@brgv/logo/loading'

/** The brgv loader over the whole window as the page opens: brgv is typed at a terminal, the cursor blinks once, then
 * it fades and the CV is there. It is all CSS, so it plays from the first paint and needs no script to go away.
 * Reduced motion skips it. */
export function Intro() {
  return (
    <div className="intro" aria-hidden="true">
      <Loading label="Opening" />
    </div>
  )
}
