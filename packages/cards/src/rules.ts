import { TILE_SIZE } from '@brgv/motifs'
import { NO_CONTROLS, type Item } from '@brgv/thread'

/** One number of a rule: its value, its unit, and what it is, when the rule has more than one. */
export interface Measure {
  readonly value: number
  readonly unit: string
  readonly of?: string
}

/** A rule of the world. "Worked out" rules decide how a path gets where its card says, and a card has no field for
 * them; "Enforced" rules decide what is allowed, and a card that breaks one is refused in sentences. */
export interface Rule {
  readonly name: string
  readonly group: 'Worked out' | 'Enforced'
  readonly says: string
  readonly values: Readonly<Record<string, Measure>>
  /** The rules whose numbers it uses, by name, when it has none of its own. */
  readonly uses?: readonly string[]
}

const tile: Measure = { value: TILE_SIZE, unit: 'm', of: 'a tile' }
const bendChange: Measure = { value: 0.036, unit: '°/m per m', of: 'the most a bend changes' }

/** Where a twist happens along a path: spread evenly along all of it, or only on its straight runs. */
export const TWIST_PLACES = ['even', 'straights'] as const

export type TwistPlace = (typeof TWIST_PLACES)[number]

/** Where the world puts a card's twist. One rule, not a card's field: `even` until Bhargav chooses. */
export const TWIST_PLACE: TwistPlace = 'even'

const twistSays: Record<TwistPlace, string> = {
  even: 'A twist spreads evenly along the whole path.',
  straights: 'A twist happens only on the straight runs, shared by their lengths and eased in and out on each, so bends are ridden at a steady roll.',
}

/** The world's rules, each number in one place. Proposed 2026-12-04, waiting for Bhargav's review of the examples. */
export const RULES = {
  grid: {
    name: 'Fit the grid',
    group: 'Worked out',
    says: 'A path is as wide as its lanes, each one tile wide.',
    values: { tile },
  },
  bends: {
    name: 'Smooth bends',
    group: 'Worked out',
    says: 'Each change of bend eases over its own window: the narrowest that keeps the change within the limit.',
    values: { change: bendChange, shortest: { value: 20, unit: 'm', of: 'the shortest ease' } },
  },
  lean: {
    name: 'The tighter the bend, the more it leans',
    group: 'Worked out',
    says: 'Like a velodrome built for one speed, the lean grows with the bend, up to a limit.',
    values: { radius: { value: 64, unit: 'm', of: 'a bend of this radius' }, leans: { value: 20, unit: '°', of: 'leans this far' }, most: { value: 45, unit: '°', of: 'the most it leans' } },
  },
  leanLeads: {
    name: 'The lean leads',
    group: 'Worked out',
    says: 'The lean eases over a wider window than the bend, so it starts before each bend and ends after it.',
    values: { lead: { value: 2, unit: '×', of: 'the bend’s window' } },
  },
  twist: {
    name: 'Where the twist happens',
    group: 'Worked out',
    says: twistSays[TWIST_PLACE],
    values: {},
    uses: ['Smoothness'],
  },
  camera: {
    name: 'One camera, sized from the width',
    group: 'Worked out',
    says: 'Every path is ridden by the same camera, scaled to how wide the path is.',
    values: {
      behind: { value: 1, unit: '× width', of: 'behind' },
      height: { value: 0.4, unit: '× width', of: 'above' },
      ahead: { value: 1.3, unit: '× width', of: 'looking ahead' },
      lean: { value: 0.6, unit: '× the lean', of: 'leaning with the path' },
      glide: { value: 0.2, unit: 's', of: 'gliding' },
      scroll: { value: 10, unit: 'px per m', of: 'scrolling' },
    },
  },
  tightest: {
    name: 'Tightest bend',
    group: 'Worked out',
    says: 'No bend is tighter than the path’s width allows: when one would be, the whole path grows, keeping its shape, until it fits.',
    values: { radius: { value: 2, unit: '× width', of: 'the least radius' } },
  },
  sphere: {
    name: 'A sphere is rings of tiles',
    group: 'Worked out',
    says: 'A sphere is tiled in rings round its axis, each a tile wide and a whole number of tiles round, with a round tile closing each pole.',
    values: { tile },
  },
  sphereRide: {
    name: 'A sphere turns under the camera',
    group: 'Worked out',
    says: 'A sphere is ridden like the widest path that may bend as tightly as it does, but the camera stays and the sphere rolls under it, whichever way it is pushed, without end.',
    values: { lanes: { value: 3, unit: 'lanes', of: 'the widest path it is ridden as' } },
    uses: ['One camera, sized from the width', 'Tightest bend'],
  },
  smoothness: {
    name: 'Smoothness',
    group: 'Enforced',
    says: 'Nothing bends, leans or twists faster than its limit, and nothing starts or stops at once.',
    values: { lean: { value: 1, unit: '° per m', of: 'the most the surface rolls, leaning and twisting' }, bend: bendChange },
  },
  room: {
    name: 'Room to ease',
    group: 'Enforced',
    says: 'A run is long enough to hold half of the bend’s window at each of its ends.',
    values: {},
    uses: ['Smooth bends'],
  },
  clearance: {
    name: 'Clearance',
    group: 'Enforced',
    says: 'No two parts of a path come closer than its width and a gap.',
    values: { gap: { value: 2, unit: 'm', of: 'the gap beyond the width' } },
  },
  loops: {
    name: 'Loops close',
    group: 'Enforced',
    says: 'A closed path meets its start, and its turns add up to whole turns.',
    values: { turn: { value: 360, unit: '°', of: 'a whole turn' } },
  },
  tiles: {
    name: 'Whole tiles',
    group: 'Enforced',
    says: 'Every run is a whole number of tiles long.',
    values: { tile },
  },
  smallestSphere: {
    name: 'Smallest sphere',
    group: 'Enforced',
    says: 'A sphere is big enough that no tile on it bends more than an eighth of a turn.',
    values: { around: { value: 8, unit: 'tiles', of: 'the fewest round its equator' } },
  },
} as const satisfies Record<string, Rule>

const kebab = (key: string) => key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)

/** Each rule as an item, listed under its group. */
export const ruleItems: readonly Item<Rule>[] = Object.entries(RULES).map(([key, rule]: [string, Rule]) => ({
  id: `rules/${kebab(key)}`,
  name: rule.name,
  kind: 'rule',
  group: rule.group,
  says: rule.says,
  data: rule,
  controls: NO_CONTROLS,
}))
