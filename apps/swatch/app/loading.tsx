'use client'
import { Loading } from '@brgv/logo/loading'
import { HOLDS_MENU } from '@/components/Shell'

/** While a page is on its way: brgv typed at a terminal, then the cursor blinks until the page is here. It covers the
 * whole window, the wheel menu too, as the home's loading screen does, and holds the menu back until it has gone. */
export default function RouteLoading() {
  return (
    <div {...{ [HOLDS_MENU]: '' }} className="fixed inset-0 z-50">
      <Loading />
    </div>
  )
}
