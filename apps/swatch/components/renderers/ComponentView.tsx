'use client'
import { Suspense, type ComponentType } from 'react'
import { DEMOS, PLAYGROUNDS } from '@brgv/thread/demos'

type Demo = ComponentType<Record<string, unknown>>

/** A component's demo from thread, centred on the page's ground, in the flow of its page: the page gives it room
 * clear of the navigation's bar and scrolls it with the docs below. A demo wider than its room scrolls sideways in
 * its own box. The demo is given whatever else the item's data holds. */
export function ComponentView({ data }: { data: unknown }) {
  const { component, ...choices } = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>
  const Demo = typeof component === 'string' && Object.hasOwn(DEMOS, component) ? (DEMOS[component as keyof typeof DEMOS] as unknown as Demo) : undefined
  if (!Demo) return <p className="grid min-h-[60vh] place-items-center p-4 type-body">No demo for this component yet.</p>
  return (
    <div data-demo={component as string} className="overflow-x-auto">
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-8 sm:p-8">
        <Suspense>
          <Demo {...choices} />
        </Suspense>
      </div>
    </div>
  )
}

/** A component's playground from thread: one part, drawn with the props the viewer's controls set. */
export function ComponentPlayground({ data, props }: { data: unknown; props: Record<string, unknown> }) {
  const { component } = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>
  const Playground = typeof component === 'string' && Object.hasOwn(PLAYGROUNDS, component) ? PLAYGROUNDS[component as keyof typeof PLAYGROUNDS] : undefined
  if (!Playground) return null
  return (
    <Suspense>
      <Playground {...props} />
    </Suspense>
  )
}
