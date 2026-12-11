/* Dunes v1's drawing. Blobs: each outline as a flat line, seen from above. Crests and troughs: each path as a line in
   space, over its own shadow on the level, with posts to read its height by. Dunes: the land itself, one sheet
   raised to the land's heights and lit by whatever fills the air, level from its edge to the horizon.

   It draws with three.js through loom: the stage hands it its own copy, so nothing here imports three.js. Nothing
   moves by itself and nothing is left to chance, so the same part always draws the same picture. */
import type { Scene3D } from '@brgv/loom'
import type { Drawing, DrawnOn, DrawnPart } from '@brgv/world'
import { SLOTS, outlineOf, type DuneShape, type DunesPart, type DunesStage } from './dunes.ts'

/** The numbers the drawing is made of. Provisional. */
export const DUNES_DRAWN = {
  /** The land is one square sheet of this many cells a side, as wide as the dunes reach. */
  cells: 320,
  /** Past the sheet the land is level, drawn this far out, in metres, or this many reaches of the dunes if that is
   * further: past where the camera can see, so the land reaches the horizon. */
  far: 6000,
  reaches: 4,
  /** The land's colour, a role name. A cover laid on the land later gives it its own. */
  land: 'line',
  /** A line has this many pieces round, and is this wide as a share of how far the dunes reach. */
  pieces: 512,
  wide: 1 / 140,
  /** A line's colour, the picked one's, and the colour of the shadows and posts under the paths: role names. */
  line: 'overlap',
  picked: 'blue',
  under: 'line',
  /** A path has a post up to it at this many places round. */
  posts: 48,
} as const

type Three = Scene3D['three']
type Point = { readonly x: number; readonly y: number; readonly z: number }

/** What one stage draws: it takes a part's numbers into what it has made, and gives it all up again. */
interface Staged {
  readonly object: InstanceType<Three['Group']>
  /** How many triangles it draws a shape with. */
  triangles(shape: DuneShape): number
  set(part: DunesPart, on: DrawnOn): void
  dispose(): void
}

/** A closed flat line, `DUNES_DRAWN.pieces` pieces round: two rows of points to move, joined into triangles once. */
function band(THREE: Three) {
  const n = DUNES_DRAWN.pieces
  const positions = new Float32Array(n * 2 * 3)
  const index = new Uint16Array(n * 6)
  for (let p = 0; p < n; p++) {
    const [a, b, c, d] = [2 * p, 2 * p + 1, 2 * ((p + 1) % n), 2 * ((p + 1) % n) + 1]
    index.set([a, b, c, b, d, c], 6 * p)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
  return {
    geometry,
    lay(points: readonly Point[], wide: number) {
      for (let p = 0; p < n; p++) {
        const { x, y, z } = points[p]!
        // Half the width to each side, along the way out from the middle.
        const out = Math.hypot(x, y) || 1
        const [sx, sy] = [((x / out) * wide) / 2, ((y / out) * wide) / 2]
        positions.set([x - sx, y - sy, z, x + sx, y + sy, z], 6 * p)
      }
      geometry.attributes.position!.needsUpdate = true
      geometry.computeBoundingSphere()
    },
  }
}

/** The blobs and the paths: a line for each slot, shown only when its blob is there, the picked one in the colour of
 * state. With `raised`, each line is lifted to its path's height, and under it lie its shadow on the level and posts
 * from the shadow up to it. */
function lines(scene: Scene3D, raised: boolean, on: DrawnOn): Staged {
  const THREE = scene.three
  const colour = (role: string) => new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(on.colourOf(role)), side: THREE.DoubleSide })
  const [plain, picked, under] = [colour(DUNES_DRAWN.line), colour(DUNES_DRAWN.picked), colour(DUNES_DRAWN.under)]
  const quiet = new THREE.LineBasicNodeMaterial({ color: new THREE.Color(on.colourOf(DUNES_DRAWN.under)) })
  const group = new THREE.Group()
  group.name = raised ? 'dunes paths' : 'dunes blobs'
  const made = SLOTS.map(slot => {
    const line = band(THREE)
    const mesh = new THREE.Mesh(line.geometry, plain)
    mesh.name = `${raised ? 'path' : 'blob'} ${slot}`
    group.add(mesh)
    if (!raised) return { slot, line, mesh, shadow: null, posts: null }
    const shadow = band(THREE)
    const low = new THREE.Mesh(shadow.geometry, under)
    low.name = `path ${slot} shadow`
    const posts = new THREE.BufferGeometry()
    posts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUNES_DRAWN.posts * 6), 3))
    const stood = new THREE.LineSegments(posts, quiet)
    stood.name = `path ${slot} posts`
    group.add(low, stood)
    return { slot, line, mesh, shadow: { line: shadow, mesh: low }, posts: { geometry: posts, mesh: stood } }
  })
  return {
    object: group,
    // A line is two triangles a piece; a path has its shadow under it as well.
    triangles: shape => shape.count * DUNES_DRAWN.pieces * (raised ? 4 : 2),
    set(part, to) {
      const { shape } = part
      const wide = shape.reach * DUNES_DRAWN.wide
      made.forEach((each, k) => {
        const there = k < shape.count
        each.mesh.visible = there
        if (each.shadow) each.shadow.mesh.visible = there
        if (each.posts) each.posts.mesh.visible = there
        if (!there) return
        each.mesh.material = to.picked === each.slot ? picked : plain
        const outline = outlineOf(shape, k, DUNES_DRAWN.pieces)
        each.line.lay(outline.map(p => ({ x: p.x, y: p.y, z: raised ? p.rise : 0 })), wide)
        each.shadow?.line.lay(outline.map(p => ({ x: p.x, y: p.y, z: 0 })), wide / 2)
        if (each.posts) {
          const stood = each.posts.geometry.attributes.position!
          const every = DUNES_DRAWN.pieces / DUNES_DRAWN.posts
          for (let post = 0; post < DUNES_DRAWN.posts; post++) {
            const p = outline[Math.round(post * every) % DUNES_DRAWN.pieces]!
            ;(stood.array as Float32Array).set([p.x, p.y, 0, p.x, p.y, p.rise], 6 * post)
          }
          stood.needsUpdate = true
          each.posts.geometry.computeBoundingSphere()
        }
      })
    },
    dispose() {
      group.removeFromParent()
      for (const each of made) {
        each.line.geometry.dispose()
        each.shadow?.line.geometry.dispose()
        each.posts?.geometry.dispose()
      }
      for (const material of [plain, picked, under, quiet]) material.dispose()
    },
  }
}

/** The land: one sheet of `DUNES_DRAWN.cells` cells a side, as wide as the dunes reach, each corner raised to the
 * land's height there and facing the way the land does; and round it the level, out to the horizon. It is lit by the
 * scene's own light, so a sky lights it, and it goes into a sky's haze. */
function land(scene: Scene3D, on: DrawnOn): Staged {
  const THREE = scene.three
  const cells = DUNES_DRAWN.cells
  const side = cells + 1
  const positions = new Float32Array(side * side * 3)
  const normals = new Float32Array(side * side * 3)
  const index = new Uint32Array(cells * cells * 6)
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const [a, b] = [j * side + i, (j + 1) * side + i]
      index.set([a, a + 1, b, a + 1, b + 1, b], 6 * (j * cells + i))
    }
  }
  const sheet = new THREE.BufferGeometry()
  sheet.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  sheet.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  sheet.setIndex(new THREE.BufferAttribute(index, 1))

  // The level round the sheet: a square frame of eight triangles, from the sheet's edge out to the horizon.
  const frame = new THREE.BufferGeometry()
  const corners = new Float32Array(8 * 3)
  frame.setAttribute('position', new THREE.BufferAttribute(corners, 3))
  frame.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: 24 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3))
  frame.setIndex([0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4])

  const material = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(on.colourOf(DUNES_DRAWN.land)), roughness: 1, metalness: 0 })
  const group = new THREE.Group()
  group.name = 'dunes'
  const raised = new THREE.Mesh(sheet, material)
  raised.name = 'dunes land'
  const level = new THREE.Mesh(frame, material)
  level.name = 'dunes level'
  group.add(raised, level)

  return {
    object: group,
    triangles: () => 2 * cells * cells + 8,
    set(part, to) {
      const half = part.shape.reach
      const cell = (2 * half) / cells
      for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
          const [x, y] = [-half + i * cell, -half + j * cell]
          positions.set([x, y, to.land.height(x, y)], 3 * (j * side + i))
        }
      }
      // Each corner faces the way the sheet rises between the corners beside it. At the sheet's edge the land is level.
      const z = (i: number, j: number) => positions[3 * (Math.min(cells, Math.max(0, j)) * side + Math.min(cells, Math.max(0, i))) + 2]!
      for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
          const [dx, dy] = [(z(i + 1, j) - z(i - 1, j)) / (2 * cell), (z(i, j + 1) - z(i, j - 1)) / (2 * cell)]
          const long = Math.hypot(dx, dy, 1)
          normals.set([-dx / long, -dy / long, 1 / long], 3 * (j * side + i))
        }
      }
      sheet.attributes.position!.needsUpdate = true
      sheet.attributes.normal!.needsUpdate = true
      sheet.computeBoundingSphere()
      const far = Math.max(DUNES_DRAWN.far, DUNES_DRAWN.reaches * half)
      const edge = to.land.height(half, half)
      corners.set([-half, -half, edge, half, -half, edge, half, half, edge, -half, half, edge, -far, -far, edge, far, -far, edge, far, far, edge, -far, far, edge])
      frame.attributes.position!.needsUpdate = true
      frame.computeBoundingSphere()
    },
    dispose() {
      group.removeFromParent()
      sheet.dispose()
      frame.dispose()
      material.dispose()
    },
  }
}

const STAGED: Readonly<Record<DunesStage, (scene: Scene3D, on: DrawnOn) => Staged>> = {
  blobs: (scene, on) => lines(scene, false, on),
  crests: (scene, on) => lines(scene, true, on),
  dunes: land,
}

const measured = (shape: DuneShape, stage: DunesStage) => ({ reach: shape.reach, high: stage === 'blobs' ? 0 : stage === 'crests' ? shape.top - shape.height : shape.top })

export const drawing: Drawing<DunesPart> = {
  draw(scene, part, on): DrawnPart<DunesPart> {
    const stage = part.stage
    const staged = STAGED[stage](scene, on)
    staged.set(part, on)
    let shape = part.shape
    return {
      object: staged.object,
      get triangles() { return staged.triangles(shape) },
      get reach() { return measured(shape, stage).reach },
      get high() { return measured(shape, stage).high },
      seen: stage === 'blobs' ? 'above' : 'across',
      // Another stage is another drawing; within one, a change is only other numbers.
      update(next, to) {
        if (next.stage !== stage) return false
        staged.set(next, to)
        shape = next.shape
        return true
      },
      dispose: () => staged.dispose(),
    }
  },
}
