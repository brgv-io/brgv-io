/* Who shows the lab. By itself (`pnpm --filter lab dev`), the lab is the whole page: its addresses start at #/ and it
   has no Home. Inside the control center, the control center says so before the lab is drawn: the lab's addresses
   start where the control center keeps them (#/world-lab/), and its pages lead with a link to the control center's
   Home. */

export interface Host {
  /** Where the lab's part of the address's hash starts, such as "#/world-lab/". */
  readonly base: string
  /** The address of the host's Home, such as "#/". */
  readonly home: string
}

let host: Host | null = null

/** Called by the host once, before it draws the lab. */
export const hostedBy = (by: Host) => void (host = by)

/** The host, or null when the lab is the whole page. */
export const hostOf = (): Host | null => host
