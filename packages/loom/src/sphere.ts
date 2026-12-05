import type { Frame } from './path.ts'
import type { Ride, Shot } from './ride.ts'
import type { Segments } from './skin.ts'
import type { Xyz } from './space.ts'
import { FIELD_OF_VIEW } from './stage.ts'
import { TILE_CORNER_SEGMENTS } from './tiles.ts'
import { add, cross, dot, size, times, unit, xyz } from './vector.ts'
import { LOOP_ELEVATION, MARGIN } from './view.ts'

// A sphere of tiles, and how it is turned and seen: the plain maths that make-sphere.ts does again on the GPU, so it
// can be tested without a screen. The sphere's centre is at 0, 0, 0 and, as it is made, its axis runs left and right,
// along y. A place on it has an address like a path's: `s` metres round its equator from the top, forward along x, and
// `across` metres from the equator toward the left pole. It can then be rolled any way, without end (`sphereRoll`).

/** One ring of tiles round the sphere's axis. Its edges are parallels, `low` and `high` radians from the equator (+
 * toward the left pole); its tiles' sides are meridians, `span` radians apart. */
export interface SphereRing {
  readonly tiles: number
  readonly low: number
  readonly high: number
  readonly span: number
  /** Its tiles' corner radius, in metres: the skin's, or less where a tile is too narrow for it. */
  readonly corner: number
  /** How many flat pieces a tile is cut into round the ring, each edge within `MAX_SAG` of its parallel. */
  readonly along: number
  /** How many tiles the rings before it hold. */
  readonly first: number
}

/** A sphere tiled in rings round its axis, ring 0 nearest the left pole, with a round tile, a cap, closing each pole.
 * Pole to pole is shared evenly: each ring is `pitch` radians wide, and each cap reaches half as far from its pole.
 * Each tile is its cell less `gap` metres, so neighbours are `gap` apart. A tile's top is on the sphere, its underside
 * `thickness` below. */
export interface SphereGrid {
  readonly radius: number
  readonly thickness: number
  readonly gap: number
  readonly pitch: number
  readonly rings: readonly SphereRing[]
  /** How many flat pieces a tile is cut into from one edge of its ring to the other. */
  readonly across: number
  /** How many tiles the rings hold; the two caps are besides. */
  readonly tiles: number
}

/** The furthest the edge of one of a tile's flat pieces may stray from the arc it stands for, in metres. */
export const MAX_SAG = 0.005

/** The fewest tiles in a ring. */
export const MIN_RING = 3

/** How many flat pieces an arc `length` metres long of a circle of `radius` is cut into to stay within `MAX_SAG`. */
const piecesFor = (length: number, radius: number) => Math.max(1, Math.ceil(length / Math.sqrt(8 * MAX_SAG * radius) - 1e-9))

/** The grid of tiles for a sphere: as many rings as fit from pole to pole at the skin's length, less one for the two
 * caps, each ring with the whole number of tiles nearest the skin's length round its middle. */
export function sphereGrid(radius: number, thickness: number, skin: Segments): SphereGrid {
  const gap = Math.max(0, skin.gap ?? 0)
  const count = Math.max(1, Math.round((Math.PI * radius) / skin.length) - 1)
  const pitch = Math.PI / (count + 1)
  let first = 0
  const rings = Array.from({ length: count }, (_, i): SphereRing => {
    const high = Math.PI / 2 - (i + 0.5) * pitch
    const low = high - pitch
    const tiles = Math.max(MIN_RING, Math.round((2 * Math.PI * radius * Math.cos((low + high) / 2)) / skin.length))
    const span = (2 * Math.PI) / tiles
    const widest = radius * (low < 0 && high > 0 ? 1 : Math.cos(Math.min(Math.abs(low), Math.abs(high))))
    const narrowest = radius * Math.cos(Math.max(Math.abs(low), Math.abs(high)))
    const corner = Math.max(0, Math.min(skin.cornerRadius, (pitch * radius - gap) / 2, (narrowest * span - gap) / 2))
    const ring = { tiles, low, high, span, corner, along: piecesFor(widest * span, widest), first }
    first += tiles
    return ring
  })
  return { radius, thickness, gap, pitch, rings, across: piecesFor(pitch * radius, radius), tiles: first }
}

/** One tile's cell: its middle meridian (`lon`, radians round the equator from the top, forward), how far apart its
 * sides are (`span`), its ring's edges and its corner radius. */
export interface SphereCell {
  readonly lon: number
  readonly span: number
  readonly low: number
  readonly high: number
  readonly corner: number
}

/** Tile `tile` of ring `ring`; tile 0 starts at the top of the sphere and the others follow forward. */
export function sphereCell(grid: SphereGrid, ring: number, tile: number): SphereCell {
  const { span, low, high, corner } = grid.rings[ring]
  return { lon: (tile + 0.5) * span, span, low, high, corner }
}

/** The way out from the centre at `lon` radians round the equator and `lat` radians toward the left pole. */
const outAt = (lon: number, lat: number) => xyz(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon))
const forwardAt = (lon: number) => xyz(Math.cos(lon), 0, -Math.sin(lon))
const leftAt = (lon: number, lat: number) => xyz(-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon))

/** Where an address on a sphere of `radius` is, and which way forward (round the axis), left (toward the left pole)
 * and up (out from the centre) point there, before the sphere is turned. */
export function sphereFrame(radius: number, address: { readonly s: number; readonly across: number; readonly above?: number }): Frame {
  const [lon, lat] = [address.s / radius, address.across / radius]
  const up = outAt(lon, lat)
  return { at: times(up, radius + (address.above ?? 0)), forward: forwardAt(lon), left: leftAt(lon, lat), up }
}

/** One tile's shape before it is bent, the same for every tile cut into as many pieces. A vertex is a point of the
 * tile's inner rectangle (the tile less its corner radius all round), `u` across it forward and `v` toward the left
 * pole, each from −0.5 to 0.5, moved `round` corner radii out from there: 0, 0 inside, one radius out on the edges and
 * round the corners. `depth` is 0 on the top and 1 on the underside. The normals are forward, left and up of the tile's
 * own place. `side` is 1 on the sides, 0 on the top. Three indices a triangle, counter-clockwise seen from outside.
 * There is no underside: a sphere's is never seen. */
export interface SphereTileShape {
  /** u, v and depth. */
  readonly positions: Float32Array
  readonly rounds: Float32Array
  readonly normals: Float32Array
  readonly side: Float32Array
  readonly indices: Uint16Array | Uint32Array
}

/** A tile cut into `along` pieces round its ring and `across` pieces from one edge of the ring to the other, with
 * `corner` straight pieces to a rounded corner. */
export function sphereTileShape(along: number, across: number, corner = TILE_CORNER_SEGMENTS): SphereTileShape {
  const positions: number[] = []
  const rounds: number[] = []
  const normals: number[] = []
  const side: number[] = []
  const indices: number[] = []
  const vertex = (u: number, v: number, ox: number, oy: number, depth: number, onSide: boolean) => {
    positions.push(u, v, depth)
    rounds.push(ox, oy)
    normals.push(...(onSide ? [ox, oy, 0] : [0, 0, 1]))
    side.push(onSide ? 1 : 0)
    return positions.length / 3 - 1
  }
  const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d)
  const [us, vs] = [along, across].map(n => Array.from({ length: n + 1 }, (_, i) => i / n - 0.5))

  // The top: the inner rectangle, a strip out to each edge, and a fan round each corner.
  const inner = vs.map(v => us.map(u => vertex(u, v, 0, 0, 0, false)))
  for (let j = 0; j < across; j++) for (let i = 0; i < along; i++) quad(inner[j][i], inner[j][i + 1], inner[j + 1][i + 1], inner[j + 1][i])
  const [right, left] = [us.map(u => vertex(u, -0.5, 0, -1, 0, false)), us.map(u => vertex(u, 0.5, 0, 1, 0, false))]
  const [behind, ahead] = [vs.map(v => vertex(-0.5, v, -1, 0, 0, false)), vs.map(v => vertex(0.5, v, 1, 0, 0, false))]
  for (let i = 0; i < along; i++) {
    quad(right[i], right[i + 1], inner[0][i + 1], inner[0][i])
    quad(inner[across][i], inner[across][i + 1], left[i + 1], left[i])
  }
  for (let j = 0; j < across; j++) {
    quad(behind[j], inner[j][0], inner[j + 1][0], behind[j + 1])
    quad(inner[j][along], ahead[j], ahead[j + 1], inner[j + 1][along])
  }
  /** The quarter turn round the corner at `u`, `v`, from `start` quarter turns on: [ox, oy] at each step. */
  const arc = (start: number) => Array.from({ length: corner + 1 }, (_, k) => {
    const a = (start + k / corner) * (Math.PI / 2)
    return [Math.cos(a), Math.sin(a)] as const
  })
  // Counter-clockwise from the corner ahead on the left: [u, v, the quarter turn its arc starts at, its inner vertex].
  const corners = [[0.5, 0.5, 0, inner[across][along]], [-0.5, 0.5, 1, inner[across][0]], [-0.5, -0.5, 2, inner[0][0]], [0.5, -0.5, 3, inner[0][along]]] as const
  for (const [u, v, start, centre] of corners) {
    const rim = arc(start).map(([ox, oy]) => vertex(u, v, ox, oy, 0, false))
    for (let k = 0; k < corner; k++) indices.push(centre, rim[k], rim[k + 1])
  }

  // The sides: round the outline counter-clockwise, a wall from the top down to the underside.
  const outline: (readonly [u: number, v: number, ox: number, oy: number])[] = [
    ...us.map(u => [u, -0.5, 0, -1] as const),
    ...arc(3).slice(1, -1).map(([ox, oy]) => [0.5, -0.5, ox, oy] as const),
    ...vs.map(v => [0.5, v, 1, 0] as const),
    ...arc(0).slice(1, -1).map(([ox, oy]) => [0.5, 0.5, ox, oy] as const),
    ...[...us].reverse().map(u => [u, 0.5, 0, 1] as const),
    ...arc(1).slice(1, -1).map(([ox, oy]) => [-0.5, 0.5, ox, oy] as const),
    ...[...vs].reverse().map(v => [-0.5, v, -1, 0] as const),
    ...arc(2).slice(1, -1).map(([ox, oy]) => [-0.5, -0.5, ox, oy] as const),
  ]
  const wall = outline.map(([u, v, ox, oy]) => ({ high: vertex(u, v, ox, oy, 0, true), low: vertex(u, v, ox, oy, 1, true) }))
  for (let i = 0; i < wall.length; i++) {
    const [p, q] = [wall[i], wall[(i + 1) % wall.length]]
    quad(p.low, q.low, q.high, p.high)
  }

  const count = positions.length / 3
  return {
    positions: new Float32Array(positions),
    rounds: new Float32Array(rounds),
    normals: new Float32Array(normals),
    side: new Float32Array(side),
    indices: count < 65536 ? new Uint16Array(indices) : new Uint32Array(indices),
  }
}

/** Where a vertex of a tile's shape lands in its cell, as the GPU bends it: radians round the equator and toward the
 * left pole. Its sides lie on its cell's meridians and its other two edges on its ring's parallels, each half a gap
 * in, and its corners are round in metres measured from those edges: true arcs to millimetres near the equator, and up
 * to 6% of the radius flatter on the ring beside a pole, whose own edge there is a tight curve. */
function landed(grid: SphereGrid, cell: SphereCell, u: number, v: number, ox: number, oy: number) {
  const { radius, gap } = grid
  const tall = (cell.high - cell.low) / 2 - (gap / 2 + cell.corner) / radius
  const lat = (cell.low + cell.high) / 2 + 2 * v * tall + (oy * cell.corner) / radius
  const reach = radius * Math.cos(lat)
  const forward = 2 * u * ((reach * cell.span) / 2 - gap / 2 - cell.corner) + ox * cell.corner
  return { lon: cell.lon + forward / reach, lat }
}

/** Where a vertex of a tile's shape lands on the sphere before it is turned, as the GPU bends it. */
export function onSphere(grid: SphereGrid, cell: SphereCell, u: number, v: number, ox: number, oy: number, depth: number): Xyz {
  const { lon, lat } = landed(grid, cell, u, v, ox, oy)
  return times(outAt(lon, lat), grid.radius - depth * grid.thickness)
}

/** The normal `n` of a tile's shape (x forward, y left, z up) at the same vertex, as the GPU turns it. */
export function sphereNormal(grid: SphereGrid, cell: SphereCell, u: number, v: number, ox: number, oy: number, n: Xyz): Xyz {
  const { lon, lat } = landed(grid, cell, u, v, ox, oy)
  return add(add(times(forwardAt(lon), n.x), leftAt(lon, lat), n.y), outAt(lon, lat), n.z)
}

/** A tile laid flat, not bent: a plate whose four corners, before the gap and the rounding, are its cell's corners on
 * the sphere, so its sides are straight, the two on meridians shared with its neighbours', and it is narrower toward
 * the nearer pole. `centre` is the plate's middle, a little inside the sphere; `forward`, `left` and `up` are its own
 * ways. It is `2 × tall` metres from the edge nearer the right pole to the other, and `wide + slope × y` metres from
 * its middle line to a side, `y` metres toward the left pole. `corner` is its corner radius, no more than fits. */
export interface FlatTile {
  readonly centre: Xyz
  readonly forward: Xyz
  readonly left: Xyz
  readonly up: Xyz
  readonly tall: number
  readonly wide: number
  readonly slope: number
  readonly corner: number
}

/** The flat plate for a cell, as the GPU works it out. */
export function flatTile(grid: SphereGrid, cell: SphereCell): FlatTile {
  const { radius, gap } = grid
  const [c, s] = [Math.cos(cell.span / 2), Math.sin(cell.span / 2)]
  // In the plane of the tile's middle meridian: how far out from the axis, and how far along it.
  const [low, high] = [cell.low, cell.high].map(lat => ({ out: radius * Math.cos(lat) * c, along: radius * Math.sin(lat) }))
  const tall = Math.hypot(high.out - low.out, high.along - low.along) / 2
  const [rise, run] = [(high.along - low.along) / (2 * tall), (high.out - low.out) / (2 * tall)]
  const [wLow, wHigh] = [radius * Math.cos(cell.low) * s, radius * Math.cos(cell.high) * s]
  const away = xyz(Math.sin(cell.lon), 0, Math.cos(cell.lon))
  return {
    centre: add(times(away, (low.out + high.out) / 2), xyz(0, 1, 0), (low.along + high.along) / 2),
    forward: forwardAt(cell.lon),
    left: add(times(away, run), xyz(0, 1, 0), rise),
    up: add(times(away, rise), xyz(0, 1, 0), -run),
    tall,
    wide: (wLow + wHigh) / 2,
    slope: (wHigh - wLow) / (2 * tall),
    corner: Math.max(0, Math.min(cell.corner, tall - gap / 2, Math.min(wLow, wHigh) - gap / 2)),
  }
}

/** Where a vertex of a tile's shape lands when the tile is laid flat: on its plate, each edge half a gap in, its
 * corners round in metres. */
export function onFlat(grid: SphereGrid, cell: SphereCell, u: number, v: number, ox: number, oy: number, depth: number): Xyz {
  const flat = flatTile(grid, cell)
  const y = 2 * v * (flat.tall - grid.gap / 2 - flat.corner) + oy * flat.corner
  const x = 2 * u * (flat.wide + flat.slope * y - grid.gap / 2 - flat.corner) + ox * flat.corner
  return add(add(add(flat.centre, flat.forward, x), flat.left, y), flat.up, -depth * grid.thickness)
}

/** The signed distance in metres on the sphere from the place `lon`, `lat` (radians) to a tile's rounded outline:
 * below 0 inside. The drawn tiles work out the same distance on the GPU, for their edge line. */
export function sphereTileDistance(grid: SphereGrid, cell: SphereCell, lon: number, lat: number): number {
  const { radius, gap } = grid
  const round = ((((lon - cell.lon) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI
  const reach = radius * Math.cos(lat)
  const qx = cell.corner - ((reach * cell.span) / 2 - gap / 2 - Math.abs(round) * reach)
  const qy = cell.corner - (radius * ((cell.high - cell.low) / 2 - Math.abs(lat - (cell.low + cell.high) / 2)) - gap / 2)
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - cell.corner
}

/** How far a cap reaches from its pole to its edge, in radians: half a ring's width, less half a gap. */
export const capReach = (grid: SphereGrid) => grid.pitch / 2 - grid.gap / (2 * grid.radius)

/** Which tile an address lies on: a ring's tile, a pole's cap, or null between tiles (in a gap, or where rounded
 * corners meet). `s` runs on from lap to lap. */
export function sphereTileAt(grid: SphereGrid, address: { readonly s: number; readonly across: number }): { readonly ring: number; readonly tile: number } | { readonly cap: 'left' | 'right' } | null {
  const lat = address.across / grid.radius
  if (Math.abs(lat) > Math.PI / 2) return null
  const fromPole = Math.PI / 2 - Math.abs(lat)
  if (fromPole < grid.pitch / 2) return fromPole <= capReach(grid) ? { cap: lat > 0 ? 'left' : 'right' } : null
  const ring = Math.min(grid.rings.length - 1, Math.floor((Math.PI / 2 - lat - grid.pitch / 2) / grid.pitch))
  const { span, tiles } = grid.rings[ring]
  const lon = (((address.s / grid.radius) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
  const tile = Math.min(tiles - 1, Math.floor(lon / span))
  return sphereTileDistance(grid, sphereCell(grid, ring, tile), lon, lat) <= 0 ? { ring, tile } : null
}

/** The rings whose tiles are drawn with one shape: those cut into `along` pieces round the ring. */
export interface SphereBatch {
  readonly along: number
  readonly rings: readonly number[]
  readonly tiles: number
}

/** The rings in batches by how finely their tiles are cut, the coarsest first, so the long tiles near the poles do
 * not make every tile as fine as they are. */
export function sphereBatches(grid: SphereGrid): SphereBatch[] {
  const batches = new Map<number, number[]>()
  grid.rings.forEach((ring, i) => batches.set(ring.along, [...(batches.get(ring.along) ?? []), i]))
  return [...batches].sort(([a], [b]) => a - b).map(([along, rings]) => ({ along, rings, tiles: rings.reduce((sum, i) => sum + grid.rings[i].tiles, 0) }))
}

/** A cap as a mesh: the round tile that closes a pole, its top on the sphere and a wall round its edge. `rim` is how
 * far each vertex is inside the cap's outline, in metres over its top; `side` is 1 on the wall. Laid flat, it is a
 * disc whose edge is on the sphere. */
export interface SphereCap {
  readonly positions: Float32Array
  readonly normals: Float32Array
  readonly rim: Float32Array
  readonly side: Float32Array
  readonly indices: Uint16Array | Uint32Array
}

/** The cap at the left pole (`pole` 1) or the right (−1), before the sphere is turned; bent to the sphere, or `flat`. */
export function sphereCap(grid: SphereGrid, pole: 1 | -1, flat = false): SphereCap {
  const { radius, thickness } = grid
  const reach = capReach(grid)
  const edge = radius * Math.sin(reach)
  const [rounds, sectors] = [flat ? 1 : piecesFor(radius * reach, radius), Math.max(MIN_RING, piecesFor(2 * Math.PI * edge, edge))]
  const positions: number[] = []
  const normals: number[] = []
  const rim: number[] = []
  const side: number[] = []
  const indices: number[] = []
  /** Seen from outside, `a` runs counter-clockwise round the pole. */
  const out = (fromPole: number, a: number) => xyz(Math.sin(fromPole) * Math.sin(a) * pole, Math.cos(fromPole) * pole, Math.sin(fromPole) * Math.cos(a))
  const vertex = (at: Xyz, normal: Xyz, inside: number, onSide: number) => {
    positions.push(at.x, at.y, at.z)
    normals.push(normal.x, normal.y, normal.z)
    rim.push(inside)
    side.push(onSide)
    return positions.length / 3 - 1
  }
  /** The way out along the axis, and a place on the disc `fromAxis` metres from it. */
  const axis = xyz(0, pole, 0)
  const onDisc = (fromAxis: number, a: number) => xyz(fromAxis * Math.sin(a) * pole, radius * Math.cos(reach) * pole, fromAxis * Math.cos(a))
  const top = (fromPole: number, a: number) => flat
    ? vertex(onDisc((edge * fromPole) / reach, a), axis, edge * (1 - fromPole / reach), 0)
    : vertex(times(out(fromPole, a), radius), out(fromPole, a), radius * (reach - fromPole), 0)
  const angle = (k: number) => (2 * Math.PI * k) / sectors
  const centre = top(0, 0)
  const circles = Array.from({ length: rounds }, (_, j) => Array.from({ length: sectors }, (_, k) => top((reach * (j + 1)) / rounds, angle(k))))
  for (let k = 0; k < sectors; k++) {
    const next = (k + 1) % sectors
    indices.push(centre, circles[0][k], circles[0][next])
    for (let j = 0; j + 1 < rounds; j++) indices.push(circles[j][k], circles[j + 1][k], circles[j + 1][next], circles[j][k], circles[j + 1][next], circles[j][next])
  }
  const wall = Array.from({ length: sectors }, (_, k) => {
    const [up, away] = [out(reach, angle(k)), out(flat ? Math.PI / 2 : reach + Math.PI / 2, angle(k))]
    return { high: vertex(times(up, radius), away, 0, 1), low: vertex(flat ? add(times(up, radius), axis, -thickness) : times(up, radius - thickness), away, 0, 1) }
  })
  for (let k = 0; k < sectors; k++) {
    const [p, q] = [wall[k], wall[(k + 1) % sectors]]
    indices.push(p.low, q.low, q.high, p.low, q.high, p.high)
  }
  const count = positions.length / 3
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    rim: new Float32Array(rim),
    side: new Float32Array(side),
    indices: count < 65536 ? new Uint16Array(indices) : new Uint32Array(indices),
  }
}

/** How a sphere is turned from how it was made: a rotation, as a unit quaternion x, y, z, w. */
export type Turn = readonly [x: number, y: number, z: number, w: number]

/** A sphere as it was made. */
export const UNTURNED: Turn = [0, 0, 0, 1]

/** Where a view stands over a sphere, however the sphere is turned: the way out from the centre there, and which ways
 * are ahead and left on the surface. The sphere rolls under this place. */
export interface Stand {
  readonly up: Xyz
  readonly ahead: Xyz
  readonly left: Xyz
}

/** The turn of a sphere of `radius`, turned by `turn`, once it has rolled under `stand` as if whoever stands there had
 * gone `ahead` and `left` metres over it: the tiles that way come to the place, straight, whichever way that is. A
 * sphere has no end, so it can be rolled on for ever; the turn stays a unit quaternion. */
export function sphereRoll(radius: number, turn: Turn, stand: Stand, ahead: number, left: number): Turn {
  const way = add(times(stand.ahead, ahead), stand.left, left)
  const far = size(way)
  if (!(far > 0)) return turn
  const axis = unit(cross(way, stand.up))
  const half = far / radius / 2
  const [ax, ay, az, aw] = [axis.x * Math.sin(half), axis.y * Math.sin(half), axis.z * Math.sin(half), Math.cos(half)]
  const [bx, by, bz, bw] = turn
  const rolled = [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]
  const long = Math.hypot(...rolled)
  return [rolled[0] / long, rolled[1] / long, rolled[2] / long, rolled[3] / long]
}

/** Where a place or a direction of the sphere as it was made is once the sphere is turned by `turn`. */
export function turned(turn: Turn, v: Xyz): Xyz {
  const u = xyz(turn[0], turn[1], turn[2])
  const side = cross(u, v)
  return add(add(v, side, 2 * turn[3]), cross(u, side), 2)
}

/** A view of a sphere: where the camera is, what it looks at and its up, and where it stands over the sphere. */
export interface SphereShot extends Shot {
  readonly stand: Stand
}

/** The view for a rider on top of a sphere of `radius`, which rolls under it: `behind` metres back round the equator
 * and `height` metres above the surface, looking at the surface `ahead` metres forward. It never moves; the sphere
 * rolls under the top, where ahead is forward. */
export function sphereRide(radius: number, ride: Ride): SphereShot {
  const up = outAt(-ride.behind / radius, 0)
  return { from: times(up, radius + ride.height), at: times(outAt(ride.ahead / radius, 0), radius), up, stand: { up: outAt(0, 0), ahead: forwardAt(0), left: leftAt(0, 0) } }
}

/** How far to the right of straight behind a sphere's overview stands, in degrees: the sun's side, so the half it
 * sees is the lit one, and the right pole is in sight. */
export const SPHERE_SIDE = 35

/** From where to see a whole sphere of `radius`: from behind the rider and to the right, `LOOP_ELEVATION` above, far
 * enough that the sphere fits the canvas's narrower side, which the field of view is measured across, within the
 * overview's margin. It stands over the middle of what it sees, where ahead is up the picture, so the sphere rolls
 * the same way on the screen as it does under the rider. */
export function sphereOverview(radius: number): SphereShot {
  const fits = Math.atan(Math.tan((FIELD_OF_VIEW / 2) * (Math.PI / 180)) / MARGIN)
  const distance = radius / Math.sin(fits)
  const [side, elevation] = [(SPHERE_SIDE * Math.PI) / 180, (LOOP_ELEVATION * Math.PI) / 180]
  const from = xyz(-distance * Math.cos(elevation) * Math.cos(side), -distance * Math.cos(elevation) * Math.sin(side), distance * Math.sin(elevation))
  const [up, top] = [unit(from), xyz(0, 0, 1)]
  const ahead = unit(add(top, up, -dot(top, up)))
  return { from, at: xyz(0, 0, 0), up: top, stand: { up, ahead, left: cross(up, ahead) } }
}
