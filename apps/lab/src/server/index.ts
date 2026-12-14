/* The one place that says which server the lab talks to: brgv.io's server on this Mac, at http://localhost:3300,
   unless \`VITE_BRGV_SERVER\` names another address when the lab is run or built. Nothing else in the lab knows where it
   is. */
import { clientOf, http } from './client.ts'

export const ADDRESS = (import.meta.env.VITE_BRGV_SERVER as string | undefined) || 'http://localhost:3300'

export const call = clientOf(http(ADDRESS))

export { isUnreachable, PICTURE_WAIT, type Answered } from './client.ts'
