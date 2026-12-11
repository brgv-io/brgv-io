/* World versions (W-011, W-017): a round promoted by "Make this vN", numbered in order, never changed and never
   deleted. It is made in the database at once, then shipped to git as a pull request by `brgv world ship`. It shows
   "shipping" while that pull request is open and "shipped" once it merges; one closed unmerged leaves it a version,
   not shipped. */
import { z } from 'zod'
import { WorldId } from '@brgv/world'
import { When, answers, fn } from './function.ts'
import { RoundId } from './rounds.ts'

/** Where a version stands on its way to git. */
export const SHIPPING = ['not shipped', 'shipping', 'shipped'] as const
export type Shipping = (typeof SHIPPING)[number]

/** A pull request of brgv-io's own repository, which is where a version ships. */
export const PULL_REQUEST = /^https:\/\/github\.com\/brgv-io\/brgv-io\/pull\/[1-9][0-9]*$/
const pullRequest = z.string().regex(PULL_REQUEST, { error: 'must be a pull request of brgv-io, such as https://github.com/brgv-io/brgv-io/pull/12.' }).meta({ description: "The pull request's link." })

const number = z.number().int().min(1).meta({ description: "The version's number: 1 for v1." })
const state = z.enum(SHIPPING).meta({ description: 'Where it stands: not shipped, shipping while its pull request is open, shipped once that merges.' })

/** A world version. */
export const Version = z.strictObject({
  world: WorldId,
  number,
  round: RoundId.meta({ description: 'The round it was made from, which holds its record.' }),
  madeAt: When,
  shipping: state,
  pullRequest: pullRequest.nullable().meta({ description: "Its pull request's link: null until one is opened." }),
}).meta({ title: 'World version' })
export type Version = z.infer<typeof Version>

export const make = fn({
  name: 'versions_make',
  module: 'versions',
  description: 'Makes a world version from a round: "Make this vN". The caller says the number it means to make, which must be the next one for that world; the version is then fixed for good, not shipped yet. Its record is its round\'s. It refuses a round that is not this world\'s, and a number that is not the next.',
  args: z.strictObject({ world: WorldId, round: RoundId, number }),
  answer: answers({ version: Version }),
  safeToRepeat: true,
  repeat: 'The number is the caller\'s, so making the same version from the same round again answers with the version made the first time. The same number from another round is refused.',
  writes: ['versions'],
  callers: ['owner'],
})

export const list = fn({
  name: 'versions_list',
  module: 'versions',
  description: "Lists a world's versions, v1 first: each with its number, the round it was made from, when it was made, where it stands on its way to git, and its pull request's link.",
  args: z.strictObject({ world: WorldId }),
  answer: answers({ versions: z.array(Version) }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const shipping = fn({
  name: 'versions_shipping',
  module: 'versions',
  description: "Says where a version's pull request stands, so the lab can show it: shipping when brgv world ship has opened it, shipped once Bhargav has merged it, not shipped if it was closed unmerged. A shipped version stays shipped: a call that would move it back is refused. It changes nothing else about the version, and makes none: only a version Bhargav made can ship.",
  args: z.strictObject({ world: WorldId, number, shipping: state, pullRequest }),
  answer: answers({ version: Version }),
  safeToRepeat: true,
  repeat: 'The same state and link again change nothing.',
  writes: ['versions'],
  callers: ['owner', 'agent'],
})

export const functions = [make, list, shipping] as const
