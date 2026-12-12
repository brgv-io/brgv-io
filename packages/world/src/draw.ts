/* Drawing a record (W-008, W-022): the one piece of code the lab, the still renderer and brgv.io all draw a world
   with, so they cannot disagree about what a world looks like. It draws with three.js through loom, on a stage loom
   opened. It is its own entry of the package (`@brgv/world/draw`), so reading a record, checking one and reading the
   contract never load it. Each element draws its own part, from its own folder; this lays them out in the stack's
   order and fills in what no element has given yet: a level land, and a neutral light. */
import { FIELD_OF_VIEW, light, type ColourOf, type Stage, type Xyz } from '@brgv/loom'
import type { Checked } from './check.ts'
import type { Drawing, DrawnOn, DrawnPart } from './drawing.ts'
import { FLAT, type Land } from './land.ts'
import type { Library } from './library.ts'
import { stack, type Laid, type Shown } from './stack.ts'

export type { Drawing, DrawnOn, DrawnPart } from './drawing.ts'

/** From where a world is seen across its land: `turn` is the angle round its middle and `tilt` how far above level the
 * camera is, both in radians; `away` is how far from the middle it stands, in reaches of the land. A viewing aid: it
 * is the frame's, never the record's. */
export interface WorldAngle {
  readonly turn: number
  readonly tilt: number
  readonly away: number
}

/** The side a world is first seen from, and how far it may be turned and moved. */
export const WORLD_VIEW: WorldAngle = { turn: -2.2, tilt: 0.3, away: 1.5 }
export const WORLD_TILT = { least: 0.02, most: 1.5 } as const
export const WORLD_AWAY = { least: 0.2, most: 4 } as const
/** The least the camera clears the land by, in metres. */
export const WORLD_CLEAR = 2

/** What is drawn where no element has given it yet. The level land: how far a camera stands back from it, in metres,
 * how far it is drawn, and its colour, a role name. The light is loom's neutral one: a white sun and a soft white
 * sky. */
export const PLAIN = { reach: 200, far: 6000, colour: 'line' } as const

/** From straight above, the land fills this share of the narrower side of the picture. */
const FILLS = 0.9

/** How far the camera sees: past the middle by at least this many reaches of what is drawn, so all of it is in
 * sight however far it reaches. Its nearest is this share of its furthest, so depth stays sharp. Never less than the
 * stage's own. */
const SEES = { reaches: 2, near: 1 / 40000 } as const

/** The camera's place and what it looks at, seen across a land that reaches `reach` metres from its middle and stands
 * `high` metres: it circles the middle, and never goes under the land. */
export function viewAcross(land: Land, reach: number, high: number, angle: WorldAngle): { from: Xyz; at: Xyz } {
  const tilt = Math.min(WORLD_TILT.most, Math.max(WORLD_TILT.least, angle.tilt))
  const away = Math.min(WORLD_AWAY.most, Math.max(WORLD_AWAY.least, angle.away)) * reach
  const at = { x: 0, y: 0, z: high / 2 }
  const [x, y] = [away * Math.cos(tilt) * Math.cos(angle.turn), away * Math.cos(tilt) * Math.sin(angle.turn)]
  return { from: { x, y, z: Math.max(at.z + away * Math.sin(tilt), land.height(x, y) + WORLD_CLEAR) }, at }
}

/** The camera's place, what it looks at and which way is up in the picture, seen from straight above: +y is up, and
 * all of the land is in the picture. */
export function viewAbove(reach: number): { from: Xyz; at: Xyz; up: Xyz } {
  const height = reach / FILLS / Math.tan((FIELD_OF_VIEW / 2) * (Math.PI / 180))
  return { from: { x: 0, y: 0, z: height }, at: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 } }
}

export interface DrawOptions {
  readonly colourOf: ColourOf
  /** One placed element at one of its stages, in place of the whole world (`stack`). */
  readonly shown?: Shown
  /** From where it is seen at first. Without it: as the element shown by itself asks, or across the land. */
  readonly seen?: 'above' | 'across'
  /** The slot picked in the stage shown, for a drawing to mark. The viewer's, never the record's. */
  readonly picked?: string
}

/** A record, drawn on a stage. */
export interface DrawnWorld {
  /** The land as Terrain's elements left it. */
  readonly land: Land
  /** How far from the middle what is drawn reaches, and how high it stands, in metres. */
  readonly reach: number
  readonly high: number
  /** How many triangles it is drawn with. */
  readonly triangles: number
  /** How long the land took to build, the last time it was built: making each element and its shapes, in
   * milliseconds. */
  readonly buildMs: number
  /** From where it is seen now. */
  readonly seen: 'above' | 'across'
  /** Places the stage's camera: from straight above, or across the land from an angle. With nothing, where it is
   * seen from now. Haze is left out from above, so looking from the other side redraws the air. */
  look(from?: 'above' | WorldAngle): void
  /** Draws another record, or the same record seen another way, on the same stage. What an element can take as a
   * change of numbers it takes; the rest is drawn again. A record that is refused changes nothing. */
  update(record: unknown, options?: Omit<DrawOptions, 'colourOf'>): Promise<Checked>
  /** Takes everything it drew off the stage, and its light with it. */
  dispose(): void
}

export type Drew = { readonly ok: true; readonly world: DrawnWorld } | { readonly ok: false; readonly problems: readonly string[] }

interface Standing {
  readonly key: string
  readonly drawing: Drawing
  readonly drawn: DrawnPart
}

/** Draws a record on a stage: Terrain's elements, in Terrain's order, each drawing its own part on the land as the
 * ones before it left it. Where nothing drawn shapes the land it is level, and where nothing fills the air the light
 * is neutral. The same record always draws the same picture. A record that fails the check is refused in the check's
 * own sentences, and nothing is drawn. */
export async function drawWorld(stage: Stage, record: unknown, library: Library, options: DrawOptions): Promise<Drew> {
  const THREE = stage.three
  const { colourOf } = options
  let standing: Standing[] = []
  let plain: { dispose(): void } | null = null
  let unlit: (() => void) | null = null
  let land: Land = FLAT
  let [reach, high, triangles, buildMs] = [PLAIN.reach as number, 0, 0, 0]
  let seen: 'above' | 'across' = options.seen ?? 'across'
  let angle: WorldAngle = WORLD_VIEW
  /** Which element is shown by itself, and at which stage: '' when the whole world is drawn. */
  let showing: string | null = null
  let last: { laid: readonly Laid[]; picked?: string } = { laid: [] }
  const camera = { near: stage.camera.near, far: stage.camera.far }

  const levelLand = () => {
    const geometry = new THREE.PlaneGeometry(2 * PLAIN.far, 2 * PLAIN.far)
    const material = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(colourOf(PLAIN.colour)), roughness: 1, metalness: 0 })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = 'level land'
    stage.scene.add(mesh)
    return {
      dispose() {
        mesh.removeFromParent()
        geometry.dispose()
        material.dispose()
      },
    }
  }

  const on = (each: Laid, picked: string | undefined): DrawnOn => ({ before: each.before, land: each.land, colourOf, seen, ...(picked !== undefined && each.stage ? { picked } : {}) })

  const place = () => {
    const view = seen === 'above' ? viewAbove(reach) : { ...viewAcross(land, reach, high, angle), up: undefined }
    const away = Math.hypot(view.from.x - view.at.x, view.from.y - view.at.y, view.from.z - view.at.z)
    stage.camera.far = Math.max(camera.far, away + SEES.reaches * reach)
    stage.camera.near = Math.max(camera.near, stage.camera.far * SEES.near)
    stage.camera.updateProjectionMatrix()
    stage.look(view.from, view.at, view.up)
  }

  /** Draws what a stack laid: a part that is already there takes the change if it can, and is drawn again if not. */
  const lay = (laid: readonly Laid[], drawings: readonly Drawing[], picked: string | undefined) => {
    const next: Standing[] = laid.map((each, i) => {
      const key = `${each.at} ${each.placed.element} v${each.placed.version} ${each.stage ?? ''}`
      const had = standing.find(one => one.key === key)
      const ground = on(each, picked)
      if (had?.drawn.update?.(each.part, ground)) return had
      const drawn = drawings[i]!.draw(stage, each.part, ground)
      stage.scene.add(drawn.object)
      return { key, drawing: drawings[i]!, drawn }
    })
    for (const one of standing) if (!next.includes(one)) one.drawn.dispose()
    standing = next
  }

  const draw = async (to: unknown, how: Omit<DrawOptions, 'colourOf'>): Promise<Checked> => {
    const began = performance.now()
    const stacked = stack(to, library, how.shown)
    if (!stacked.ok) return { ok: false, problems: stacked.problems }
    const made = performance.now() - began
    const drawings = await Promise.all(stacked.laid.map(each => each.version.drawing()))
    const drawing = performance.now()
    const alone = stacked.laid.find(each => each.stage !== undefined)
    const shows = alone ? `${alone.at} ${alone.stage}` : ''
    if (how.seen) seen = how.seen
    lay(stacked.laid, drawings, how.picked)
    if (!how.seen && shows !== showing) {
      // What is shown has changed: it is first seen from where it asks to be, an element by itself from where its
      // drawing says, anything else across the land. After that the view is whoever is looking's to change.
      const asked = (alone && standing[0]?.drawn.seen) || 'across'
      if (asked !== seen) {
        seen = asked
        lay(stacked.laid, drawings, how.picked)
      }
    }
    showing = shows
    last = { laid: stacked.laid, ...(how.picked !== undefined ? { picked: how.picked } : {}) }
    land = stacked.land

    // What no element has given yet. An element that will shape the land, shown before it has, is seen on nothing.
    const level = !stacked.shaped && !(alone && alone.version.gives.includes('shape'))
    if (level && !plain) plain = levelLand()
    if (!level && plain) plain = (plain.dispose(), null)
    const lit = stacked.laid.some(each => each.version.gives.includes('air'))
    if (!lit && !unlit) unlit = light(stage)
    if (lit && unlit) unlit = (unlit(), null)

    const reaches = standing.map(one => one.drawn.reach).filter(far => far > 0)
    reach = reaches.length ? Math.max(...reaches) : PLAIN.reach
    high = Math.max(0, ...standing.map(one => one.drawn.high))
    triangles = standing.reduce((sum, one) => sum + one.drawn.triangles, level ? 2 : 0)
    buildMs = made + (performance.now() - drawing)
    place()
    return { ok: true, problems: [] }
  }

  // One change at a time, in the order they were asked for.
  let queue: Promise<unknown> = Promise.resolve()
  const next = (to: unknown, how: Omit<DrawOptions, 'colourOf'>): Promise<Checked> => {
    const done = queue.then(() => draw(to, how))
    queue = done.catch(() => undefined)
    return done
  }

  const began = await next(record, options)
  if (!began.ok) return { ok: false, problems: began.problems }

  return {
    ok: true,
    world: {
      get land() { return land },
      get reach() { return reach },
      get high() { return high },
      get triangles() { return triangles },
      get buildMs() { return buildMs },
      get seen() { return seen },
      look(from) {
        const to = from === undefined ? seen : from === 'above' ? 'above' : 'across'
        if (from !== undefined && from !== 'above') angle = from
        if (to !== seen) {
          seen = to
          // Only how it is seen changed: every part takes that, or is drawn again.
          lay(last.laid, standing.map(one => one.drawing), last.picked)
        }
        place()
      },
      update: (to, how = {}) => next(to, how),
      dispose() {
        for (const one of standing) one.drawn.dispose()
        standing = []
        plain?.dispose()
        unlit?.()
        plain = unlit = null
        Object.assign(stage.camera, camera)
        stage.camera.updateProjectionMatrix()
      },
    },
  }
}
