import { Loading } from '@brgv/logo/loading'

/** While a page is on its way: brgv typed at a terminal, then the cursor blinks until the page is here. It covers the
 * whole window, the wheel menu too, as the home's loading screen does. */
export default function RouteLoading() {
  return <Loading className="fixed inset-0 z-50" />
}
