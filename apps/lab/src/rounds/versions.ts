/* How the lab says a world version (W-011, W-017): whether it is on brgv.io, and the command that ships it. A version
   reaches brgv.io only once its pull request is merged, so "shipped" is "on brgv.io". */
import type { Version } from '@brgv/api/versions'

/** "v1 · on brgv.io", "v2 · shipping", "v3 · not shipped". */
export const versionLabel = (version: Pick<Version, 'number' | 'shipping'>): string => `v${version.number} · ${version.shipping === 'shipped' ? 'on brgv.io' : version.shipping}`

/** The command that ships a version as a pull request: `brgv world ship dunes 2`. */
export const shipCommand = (world: string, number: number): string => `brgv world ship ${world} ${number}`
