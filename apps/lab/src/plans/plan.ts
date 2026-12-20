/* A world's plan as the lab shows it (W-040 to W-042): the floor's size in one line, the elements it lists with how
   often each stands and whether it is made (the kit's own, or one Bhargav approved a build of, W-047), and where
   everything is in the frame, in metres. Nothing here reads
   the server or draws: the plan's page and its frame take these, and a test holds them. */
import type { Xyz } from '@brgv/loom'
import { HEIGHT_STEP, KIT, KIT_TILE, UNIT } from '@brgv/motifs'
import type { Floor, PlanDraft } from '@brgv/api/plans'

/** A length in metres as it is said: "10 m", "0.2 m". */
const metres = (length: number) => `${Math.round(length * 1000) / 1000} m`

/** The floor's size, read: "10 × 6 tiles", and the same in metres. */
export const floorLine = (floor: Floor) => ({ tiles: `${floor.x} × ${floor.y} tiles`, metres: `${metres(floor.x * UNIT)} × ${metres(floor.y * UNIT)}` })

/** Whether the kit has an element by this id: it is made, so the plan draws it as it is, not as a plain block. */
export const inKit = (id: string) => KIT.some(each => each.id === id)

/** The ids of the elements made on the server: ones Bhargav approved a build of. None, unless given. */
export type MadeIds = ReadonlySet<string> | ReadonlyMap<string, unknown>
const NONE: MadeIds = new Set<string>()

/** Whether an element is made: the kit's own, or one Bhargav approved a build of. */
export const isMade = (id: string, made: MadeIds = NONE) => inKit(id) || made.has(id)

/** One line of the plan's elements. */
export interface Row {
  readonly id: string
  readonly name: string
  readonly says: string
  /** How many times it stands in the world. */
  readonly count: number
  /** Whether it is made: the kit's, or approved. One not made is to build. */
  readonly have: boolean
}

/** The plan's elements as they are listed: the tile the floor is made of, once for each tile of the floor, then each
 * element the plan names, in its order, with how often it stands. */
export function rowsOf(plan: PlanDraft, made: MadeIds = NONE): Row[] {
  const floor: Row = { id: `${KIT_TILE.id} floor`, name: KIT_TILE.name, says: 'The floor is made of it.', count: plan.floor.x * plan.floor.y, have: true }
  return [floor, ...plan.elements.map(each => ({ id: each.id, name: each.name, says: each.says, count: plan.places.filter(place => place.element === each.id).length, have: isMade(each.id, made) }))]
}

/** Where each tile of the floor is: its footprint's middle, with the floor's own middle at 0, 0, on z 0. */
export function tilesOf(floor: Floor): Xyz[] {
  const tiles: Xyz[] = []
  for (let y = 0; y < floor.y; y++) for (let x = 0; x < floor.x; x++) tiles.push({ x: (x + 0.5 - floor.x / 2) * UNIT, y: (y + 0.5 - floor.y / 2) * UNIT, z: 0 })
  return tiles
}

/** How high the floor's top is: what stands on the floor stands here. */
export const FLOOR_TOP = HEIGHT_STEP

/** One of the plan's elements where it stands, each time it stands: the middle of its footprint, on the floor's top,
 * and its size, in metres. */
export interface Standing {
  readonly id: string
  readonly name: string
  readonly have: boolean
  readonly size: Xyz
  readonly at: readonly Xyz[]
}

/** Every element of the plan that stands somewhere, in the plan's order. */
export function standingOf(plan: PlanDraft, made: MadeIds = NONE): Standing[] {
  return plan.elements.flatMap(each => {
    const at = plan.places.filter(place => place.element === each.id).map(place => ({
      x: (place.x + each.size.x / 2 - plan.floor.x / 2) * UNIT,
      y: (place.y + each.size.y / 2 - plan.floor.y / 2) * UNIT,
      z: FLOOR_TOP,
    }))
    return at.length ? [{ id: each.id, name: each.name, have: isMade(each.id, made), size: { x: each.size.x * UNIT, y: each.size.y * UNIT, z: each.size.steps * HEIGHT_STEP }, at }] : []
  })
}

/** The plan in a sentence, for a reader who cannot see the frame. */
export function saidOf(plan: PlanDraft, made: MadeIds = NONE): string {
  const rows = rowsOf(plan, made).slice(1).filter(row => row.count > 0)
  const standing = rows.map(row => `${row.count} × ${row.name}${row.have ? '' : ', a plain block'}`)
  return `A floor of ${floorLine(plan.floor).tiles}${standing.length ? `, with ${standing.join('; ')}` : ', with nothing on it yet'}`
}
