import { Loading } from '@brgv/logo/loading'

/** While a page is on its way: brgv typed at a terminal, then the cursor blinks until the page is here. The
 * wheel menu's bar lies over the left edge, so the terminal centres in the room beside it. */
export default function RouteLoading() {
  return <Loading style={{ paddingLeft: 'calc(var(--bar, 0px) + 16px)' }} />
}
