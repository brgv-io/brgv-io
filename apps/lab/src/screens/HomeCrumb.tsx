/* The first step of a lab page's breadcrumb inside the control center: Home, the way back to the control center's Home.
   By itself the lab has no Home, so it draws nothing (`host.ts`). */
import { BreadcrumbItem, BreadcrumbLink, BreadcrumbSeparator } from '@brgv/thread/ui/breadcrumb'
import { hostOf } from '../host.ts'

export function HomeCrumb() {
  const host = hostOf()
  if (!host) return null
  return (
    <>
      <BreadcrumbItem>
        <BreadcrumbLink href={host.home}>Home</BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator />
    </>
  )
}
