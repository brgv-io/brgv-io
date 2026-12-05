import { sphereGrid, type Segments, type SphereGrid } from '@brgv/loom'
import { SEGMENTS, TILE_THICKNESS } from '@brgv/motifs'
import { controlsFor, z, type Item } from '@brgv/thread'
import { SMALLEST_SPHERE, TILE, sphereCameraFor, type RideSettings } from '../world.ts'

/** A sphere of tiles, a platform rather than a path: the card says only how big it is, as the number of tiles round
 * its equator. How it is tiled, turned and ridden are the world's rules. */
export const SPHERE = z.strictObject({
  kind: z.literal('sphere'),
  around: z.number().int(),
})

export type Sphere = z.input<typeof SPHERE>

/** How a viewer shows a sphere: riding on top of it, or all of it. Pushing it rolls it in both. */
export const SPHERE_VIEWS = ['ride', 'overview'] as const

export type SphereView = (typeof SPHERE_VIEWS)[number]

/** How a viewer lays a sphere's tiles, to try: bent onto the sphere, or flat, each a plate with its corners on it. */
export const SPHERE_TILES = ['bent', 'flat'] as const

export type SphereTiles = (typeof SPHERE_TILES)[number]

/** The widest gap a viewer may try between a sphere's tiles, in metres. */
export const WIDEST_GAP = 2

/** The sphere's radius, in metres: its equator is `around` whole tiles long. */
export const radiusOf = (card: Sphere) => (card.around * TILE) / (2 * Math.PI)

/** Where a sphere card breaks the rules, in sentences. */
export function sphereRefusals(card: Sphere): string[] {
  if (card.around >= SMALLEST_SPHERE) return []
  return [`The sphere is ${card.around} ${card.around === 1 ? 'tile' : 'tiles'} round; a sphere is at least ${SMALLEST_SPHERE} tiles round, so that no tile bends more than an eighth of a turn.`]
}

export interface BuiltSphere {
  /** The sphere's rings of tiles and its caps; null when the card has problems. */
  readonly grid: SphereGrid | null
  readonly skin: Segments
  /** The world's camera for the sphere, and how many pixels of scrolling roll it a metre. */
  readonly ride: RideSettings
  /** How far round the equator is, in metres: one whole turn. */
  readonly length: number
  /** What is wrong with the card, in sentences. */
  readonly problems: readonly string[]
}

/** Builds a sphere card by the world's rules: its radius from the tiles round its equator, its rings of tiles in the
 * tile's thickness and look, and the camera for its size. A card that breaks a rule is refused in sentences. `gap` is
 * a viewer's trial, not the card's: that many metres are left between the tiles. */
export function buildSphere(card: unknown, gap = 0): BuiltSphere {
  const parsed = SPHERE.safeParse(card)
  if (!parsed.success) {
    const said = parsed.error.issues.map(issue => issue.code === 'unrecognized_keys'
      ? `A card cannot say ${issue.keys.map(key => [...issue.path, key].join('.')).join(' or ')}: only how many tiles go round the sphere; the world's rules decide the rest.`
      : `The card's ${issue.path.join('.') || 'shape'} is not right: ${issue.message}.`)
    return { grid: null, skin: SEGMENTS, ride: sphereCameraFor(0), length: 0, problems: said }
  }
  const radius = radiusOf(parsed.data)
  const [ride, length] = [sphereCameraFor(radius), parsed.data.around * TILE]
  const refused = sphereRefusals(parsed.data)
  if (refused.length) return { grid: null, skin: SEGMENTS, ride, length, problems: refused }
  const skin = gap > 0 ? { ...SEGMENTS, gap } : SEGMENTS
  return { grid: sphereGrid(radius, TILE_THICKNESS, skin), skin, ride, length, problems: [] }
}

/** A sphere card as a viewer shows it: the view, and two trials, how its tiles are laid and the gap between them. */
export type ShownSphere = Sphere & { readonly view: SphereView; readonly tiles: SphereTiles; readonly gap: number }

/** The most tiles round a sphere's control goes. */
export const LARGEST_SPHERE = 120

const sphereControls = (card: ShownSphere) => controlsFor(card, {
  around: z.number().min(4).max(LARGEST_SPHERE).multipleOf(1).meta({ title: 'Tiles round', description: 'How many 10 m tiles go round the sphere’s equator. More make a bigger sphere, with more rings of tiles.' }),
  view: z.enum(SPHERE_VIEWS).meta({ title: 'View', description: 'Ride on top of the sphere, or see all of it. Scrolling rolls the sphere in both.' }),
  tiles: z.enum(SPHERE_TILES).meta({ title: 'Tiles', description: 'Bend each tile onto the sphere, or leave it flat: a plate with its corners on the sphere.' }),
  gap: z.number().min(0).max(WIDEST_GAP).multipleOf(0.1).meta({ title: 'Gap (m)', description: 'How many metres are left between the tiles.' }),
})

/** A sphere card as an item under Platforms, ridden by default. */
export function sphereItem(id: string, name: string, says: string, card: Sphere): Item<ShownSphere> {
  const data: ShownSphere = { ...card, view: 'ride', tiles: 'bent', gap: 0 }
  return { id: `sphere/${id}`, name, kind: 'card', group: 'Platforms', says, data, controls: sphereControls(data), allows: values => sphereRefusals({ kind: 'sphere', around: values.around as number }).length === 0 }
}

const sphere = (around: number): Sphere => ({ kind: 'sphere', around })

/** Example spheres. All pass but the refused one. */
export const SPHERES = {
  sphere: sphere(40),
  small: sphere(24),
  large: sphere(96),
  tooSmall: sphere(6),
} satisfies Record<string, Sphere>

export const sphereItems = [
  sphereItem('sphere', 'Sphere', 'A sphere of tiles, 40 round its equator, 127 m across. Scrolling rolls it under the camera, any way and without end.', SPHERES.sphere),
  sphereItem('small', 'Small sphere', 'Twenty-four tiles round, 76 m across: the tiles bend more and the camera comes closer.', SPHERES.small),
  sphereItem('large', 'Large sphere', 'Ninety-six tiles round, 306 m across: the horizon flattens and the rings run on like lanes.', SPHERES.large),
  sphereItem('too-small', 'Refused: too small', 'Six tiles round, fewer than a sphere may have.', SPHERES.tooSmall),
]
