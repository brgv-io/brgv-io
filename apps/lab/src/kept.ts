/* The last list of worlds the server gave, kept on this device, so the Gallery, and the lab's line on the control
   center's Home, can show it when the server can't be reached. */
import type { WorldCard } from '@brgv/api/worlds'

const KEPT = 'brgv-lab:gallery'

export interface Kept {
  readonly worlds: WorldCard[]
  /** When the server gave it. */
  readonly at: string
}

export function kept(): Kept | null {
  try {
    const text = localStorage.getItem(KEPT)
    return text ? (JSON.parse(text) as Kept) : null
  } catch {
    return null
  }
}

export function keep(worlds: WorldCard[]) {
  try {
    localStorage.setItem(KEPT, JSON.stringify({ worlds, at: new Date().toISOString() } satisfies Kept))
  } catch {
    // Not kept: the list still shows.
  }
}
