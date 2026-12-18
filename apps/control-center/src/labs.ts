/* The labs the control center holds, in the order Home shows them. A lab plugs in with an id, where its addresses
   start (#/<id>/); its name and line for its card on Home; its screens; what it says about itself on that card; and how
   it is told where it lives and where Home is, before it is drawn. */
import { useSyncExternalStore, type ComponentType } from 'react'
import { Lab } from 'lab'
import { hostedBy } from 'lab/host'
import { Summary } from 'lab/summary'

export interface LabEntry {
  readonly id: string
  readonly name: string
  readonly line: string
  readonly Screens: ComponentType
  readonly Summary: ComponentType
  readonly host: (where: { readonly base: string; readonly home: string }) => void
}

/** Home's address. */
export const HOME = '#/'

export const LABS: readonly LabEntry[] = [
  { id: 'world-lab', name: 'World Building Lab', line: 'Every world, from its brief to its check.', Screens: Lab, Summary, host: hostedBy },
]

for (const lab of LABS) lab.host({ base: `#/${lab.id}/`, home: HOME })

/** The lab an address is in, or null for Home: any address the control center doesn't know opens Home. */
export const labAt = (hash: string): LabEntry | null => LABS.find(lab => hash === `#/${lab.id}` || hash.startsWith(`#/${lab.id}/`)) ?? null

/** Where a lab's first page is. */
export const hashOfLab = (lab: LabEntry) => `#/${lab.id}/`

const subscribe = (changed: () => void) => {
  addEventListener('hashchange', changed)
  return () => removeEventListener('hashchange', changed)
}

/** The lab the window shows, or null for Home, following the address's hash. */
export const useLab = (): LabEntry | null => labAt(useSyncExternalStore(subscribe, () => location.hash))
