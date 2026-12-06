import { ACTIVE, surfaceAlong, type Active, type Along, type Shot } from '@brgv/loom'
import { controlsFor, z, type Item } from '@brgv/item'
import { TILE_SWATCHES } from '@brgv/thread'
import { VIEWS, type View } from '../ride.ts'
import { build, type Built, type Runs } from '../runs/runs.ts'
import { SEGMENTS } from '@brgv/motifs'
import { MAX_LEAN_RULE, TILE, cameraFor, leanFor, tightestFor, widthOf } from '../world.ts'

/** A ring of tiles, a platform: one lane closed on itself in a circle. The card says only how big it is, as the number of
 * tiles round it. Its lean, its camera and its tiles are the world's rules, as on any path: a ring is built as the one
 * run that turns once round. */
export const RING = z.strictObject({
  kind: z.literal('ring'),
  around: z.number().int(),
})

export type Ring = z.input<typeof RING>

/** How a viewer lays a ring's tiles, to try: bent along the ring, or flat, each a plate on the chord between its ends,
 * leaning as the ring leans there. */
export const RING_TILES = ['bent', 'flat'] as const

export type RingTiles = (typeof RING_TILES)[number]

/** The widest gap a viewer may try between a ring's tiles, in metres. */
export const WIDEST_RING_GAP = 2

/** The fewest tiles round a ring: its one lane may bend no tighter than the tightest-bend rule allows. */
export const SMALLEST_RING = Math.ceil((2 * Math.PI * tightestFor(widthOf(1))) / TILE)

/** The runs card a ring is: one lane, one run that turns once round, closed, with no twist. */
export const runsOfRing = (card: Ring): Runs => ({ kind: 'runs', lanes: 1, runs: [{ long: card.around * TILE, turn: 360 }], closed: true, twists: 0 })

const DEGREE = Math.PI / 180

/** How far the lean rule leans a ring, in degrees, to the nearest half degree: a smaller ring bends more, so leans more. */
export const ruleBankOf = (card: Ring) => Math.round((2 * leanFor((2 * Math.PI) / (card.around * TILE))) / DEGREE) / 2

/** The steepest bank a viewer may try on a ring, in degrees: the most the lean rule ever leans. */
export const STEEPEST_RING_BANK = Math.round(MAX_LEAN_RULE / DEGREE)

/** Where a ring's camera stands, as a viewer tries it: on the ring `back` metres behind the rider and `height` metres
 * over the path there, looking level at a point `aim` metres over the path where the rider is, and rolled with the
 * surface there, so what stands on the rider's tile is seen square on. */
export interface RingCamera {
  readonly back: number
  readonly height: number
  readonly aim: number
}

/** The camera for a rider `s` metres round a ring. */
export function ringShot(surface: Along, s: number, camera: RingCamera): Shot {
  const [here, behind] = [surface.frameAt(s), surface.frameAt(s - camera.back)]
  const over = (f: typeof here, high: number) => ({ x: f.at.x + f.up.x * high, y: f.at.y + f.up.y * high, z: f.at.z + f.up.z * high })
  return { from: over(behind, camera.height), at: over(here, camera.aim), up: here.up }
}

/** Where a ring card breaks the rules, in sentences. */
export function ringRefusals(card: Ring): string[] {
  if (card.around >= SMALLEST_RING) return []
  return [`The ring is ${card.around} ${card.around === 1 ? 'tile' : 'tiles'} round; a ring is at least ${SMALLEST_RING} tiles round, so that its lane bends no tighter than the tightest bend.`]
}

/** A ring built by the world's rules, as a path is, how its tiles are laid, and its camera: where it stands for a rider
 * `s` metres round. */
export type BuiltRing = Built & { readonly flat: boolean; readonly shotAt: ((s: number) => Shot) | null }

/** What a viewer tries on a ring, beyond the card: how its tiles are laid, the gap between them, how far it leans in
 * degrees (the lean rule's when not said), and its camera. */
export interface RingTrials {
  readonly tiles?: RingTiles
  readonly gap?: number
  readonly bank?: number
  readonly camera?: RingCamera
}

/** Builds a ring card: as the path it is, with its lean from the rules. A card that breaks a rule is refused in
 * sentences. The trials are a viewer's, not the card's: a `bank` leans the whole ring that many degrees instead. */
export function buildRing(card: unknown, { tiles = RING_SHOWN.tiles, gap = 0, bank, camera = RING_CAMERA }: RingTrials = {}): BuiltRing {
  const parsed = RING.safeParse(card)
  const refused = (problems: string[]): BuiltRing => ({ path: null, surface: null, ribbon: null, laid: null, skin: { ...SEGMENTS, lanes: 1 }, ride: cameraFor(widthOf(1)), problems, flat: tiles === 'flat', shotAt: null })
  if (!parsed.success) {
    return refused(parsed.error.issues.map(issue => issue.code === 'unrecognized_keys'
      ? `A card cannot say ${issue.keys.map(key => [...issue.path, key].join('.')).join(' or ')}: only how many tiles go round the ring; the world's rules decide the rest.`
      : `The card's ${issue.path.join('.') || 'shape'} is not right: ${issue.message}.`))
  }
  const said = ringRefusals(parsed.data)
  if (said.length) return refused(said)
  const made = build(runsOfRing(parsed.data))
  const surface = bank === undefined || !made.path ? made.surface : surfaceAlong(made.path, () => bank * DEGREE)
  return {
    ...made,
    surface,
    skin: gap > 0 ? { ...made.skin, gap } : made.skin,
    flat: tiles === 'flat',
    shotAt: surface ? (s: number) => ringShot(surface, s, camera) : null,
  }
}

/** Whether a ring shows its active state. */
export const RING_ACTIVE_STATES = ['on', 'off'] as const

/** The ring's active state, its own setup (range 1 chosen in swatch, 2026-12-05): which tile is active, the tiles either side of it in the range, how high
 * the active tile rises, the range's swatch (blue, the one colour of state), and how much the active tile's border glows. The tile follows what the viewer
 * looks at where it can: on swatch's home, the tile of the card in view. */
export const RING_ACTIVE: Active = { tile: 0, range: 1, height: 1.2, swatch: 'tile-blue', glow: 0.6 }

/** How a viewer sets a ring's active state, as flat values beside the others. */
export interface RingActiveShown {
  readonly active: (typeof RING_ACTIVE_STATES)[number]
  readonly activeTile: number
  readonly range: number
  readonly rise: number
  readonly activeSwatch: string
  readonly glow: number
}

/** A ring card as a viewer shows it: the view, and the trials: how its tiles are laid, the gap between them, its bank
 * in degrees, where its camera stands, and its active state. */
export type ShownRing = Ring & RingCamera & RingActiveShown & { readonly view: View; readonly tiles: RingTiles; readonly gap: number; readonly bank: number }

/** Where the ring's camera stands by default: 28 m back and 3.6 m up, looking at 5 m over the rider's tile, so it
 * sees more of the ring ahead and looks a little down on it (chosen in swatch, 2026-12-05). */
export const RING_CAMERA: RingCamera = { back: 28, height: 3.6, aim: 5 }

/** The most tiles round a ring's control goes. */
export const LARGEST_RING = 80

const ringControls = (card: ShownRing) => controlsFor(card, {
  around: z.number().min(4).max(LARGEST_RING).multipleOf(1).meta({ title: 'Tiles round', description: 'How many 10 m tiles go round the ring. More make a bigger ring that bends and leans less.' }),
  view: z.enum(VIEWS).meta({ title: 'View', description: 'Ride round the ring, see it all from above, or turn around it. Scrolling moves the ride and the turn.' }),
  tiles: z.enum(RING_TILES).meta({ title: 'Tiles', description: 'Leave each tile flat, a plate on the chord between its ends, or bend it along the ring.' }),
  gap: z.number().min(0).max(WIDEST_RING_GAP).multipleOf(0.1).meta({ title: 'Gap (m)', description: 'How many metres are left between the tiles.' }),
  bank: z.number().min(0).max(STEEPEST_RING_BANK).multipleOf(0.5).meta({ title: 'Banking (°)', description: `How far the ring leans into its circle. 0 is level; the lean rule leans a ring ${card.around} tiles round ${ruleBankOf(card)}°, a bigger one less.` }),
  back: z.number().min(2).max(60).multipleOf(0.5).meta({ title: 'Camera back (m)', description: 'How far behind the rider, round the ring, the camera stands.' }),
  height: z.number().min(0.5).max(30).multipleOf(0.1).meta({ title: 'Camera height (m)', description: 'How high over the ring the camera stands.' }),
  aim: z.number().min(0).max(15).multipleOf(0.1).meta({ title: 'Camera aim (m)', description: 'How high over the rider’s tile the camera looks: level with its own height sees what stands there square on.' }),
  active: z.enum(RING_ACTIVE_STATES).meta({ title: 'Active state', description: 'Show where to look: the active tile and the tiles in its range take the active colour and rise.' }),
  activeTile: z.number().min(0).max(LARGEST_RING - 1).multipleOf(1).meta({ title: 'Active tile', description: 'Which tile is active, counted round the ring from 0. On swatch’s home it is the tile of the card in view.' }),
  range: z.number().min(0).max(10).multipleOf(1).meta({ title: 'Range (tiles)', description: 'How many tiles either side of the active one are active too. They rise less the further they are.' }),
  rise: z.number().min(0).max(ACTIVE.highest).multipleOf(0.1).meta({ title: 'Rise (m)', description: 'How high the active tile rises; the others in the range rise by their intensity times this.' }),
  activeSwatch: z.enum(TILE_SWATCHES).meta({ title: 'Active swatch', description: 'The colour of the tiles in the range. Their border and finish follow from it by rule.' }),
  glow: z.number().min(0).max(1).multipleOf(0.05).meta({ title: 'Border glow', description: 'How much the active tile’s border glows; the others in the range glow less, as they rise less. 0 is none.' }),
})

/** The way a ring is shown by default: ridden, its tiles bent along the ring, half a metre apart, leaning as the lean
 * rule says, seen by `RING_CAMERA`. */
export const RING_SHOWN = { view: 'ride', tiles: 'bent', gap: 0.5 } as const satisfies Partial<ShownRing>

/** What the Ring example, the one swatch's home rides, is shown with beyond the defaults (chosen in swatch,
 * 2026-12-05): banked 16°, gentler than the 36° the lean rule gives a ring its size. Other rings keep the rule's. */
export const RING_PICKED = { bank: 16 } as const satisfies Partial<ShownRing>

/** The ring's active state as a viewer's flat values. */
const RING_ACTIVE_SHOWN: RingActiveShown = { active: 'on', activeTile: RING_ACTIVE.tile, range: RING_ACTIVE.range, rise: RING_ACTIVE.height, activeSwatch: RING_ACTIVE.swatch, glow: RING_ACTIVE.glow ?? 0 }

/** A ring card as a viewer shows it by default, with any `picked` values in place of the defaults. */
export const shownRing = (card: Ring, picked: Partial<ShownRing> = {}): ShownRing => ({ ...card, ...RING_SHOWN, bank: ruleBankOf(card), ...RING_CAMERA, ...RING_ACTIVE_SHOWN, ...picked })

/** The active state a shown ring says, or null when it is off. */
export const activeOf = (shown: ShownRing): Active | null =>
  shown.active === 'off' ? null : { tile: shown.activeTile, range: shown.range, height: shown.rise, swatch: shown.activeSwatch, glow: shown.glow }

/** The trials a shown ring says, to build it with. */
export const trialsOf = (shown: ShownRing): RingTrials => ({ tiles: shown.tiles, gap: shown.gap, bank: shown.bank, camera: { back: shown.back, height: shown.height, aim: shown.aim } })

/** A ring card as an item under Platforms. */
export function ringItem(id: string, name: string, says: string, card: Ring, picked: Partial<ShownRing> = {}): Item<ShownRing> {
  const data = shownRing(card, picked)
  return { id: `ring/${id}`, name, kind: 'card', group: 'Platforms', says, data, controls: ringControls(data), allows: values => ringRefusals({ kind: 'ring', around: values.around as number }).length === 0 }
}

const ring = (around: number): Ring => ({ kind: 'ring', around })

/** Example rings. All pass but the refused one. */
export const RINGS = {
  ring: ring(20),
  large: ring(48),
  tooSmall: ring(10),
} satisfies Record<string, Ring>

export const ringItems = [
  ringItem('ring', 'Ring', 'One lane of tiles round a 200 m circle, leaning 16° into it: swatch’s home rides it, with a package standing on every fifth tile.', RINGS.ring, RING_PICKED),
  ringItem('large', 'Large ring', 'Forty-eight tiles round, 480 m: it bends less, so it leans less and the tiles lie nearly level.', RINGS.large),
  ringItem('too-small', 'Refused: too small', 'Ten tiles round, fewer than a ring may have.', RINGS.tooSmall),
]
