import type { BufferGeometry, Material, Node } from 'three/webgpu'
import { lookOf } from './look.ts'
import type { Drawn } from './make.ts'
import type { Segments } from './skin.ts'
import type { ColourOf, Scene3D } from './space.ts'
import { sphereBatches, sphereCap, sphereCell, sphereTileShape, type SphereGrid, type Turn } from './sphere.ts'

export interface DrawnSphere extends Drawn {
  readonly grid: SphereGrid
  /** How many tiles are drawn, the two caps included. */
  readonly count: number
  readonly triangles: number
  /** How many shapes the rings' tiles are drawn with; the caps are besides. */
  readonly batches: number
  /** Whether the tiles are laid flat rather than bent onto the sphere. */
  readonly flat: boolean
  /** Turns the sphere to `to` from how it was made. */
  turn(to: Turn): void
}

/** Draws a sphere as tiles: one tile's shape, drawn once a cell and bent onto the sphere on the GPU. Each vertex is
 * placed from its cell (its middle meridian, how far apart its sides are, its ring's two parallels) so that a tile's
 * sides lie on meridians, its other edges on parallels and its corners are round in metres, whatever the ring; the
 * rings near the poles hold fewer, more tapered tiles, and a round tile, made on the CPU, closes each pole. Rings whose
 * tiles need as many pieces share one shape (`sphereBatches`). The tiles look like the skin's segments: the face colour
 * with an edge line inside each tile's rounded outline, the sides in the edge colour. The whole is one object that
 * turns about its centre; nothing else moves.
 * With `flat` the tiles are not bent: each is a flat plate with its cell's corners on the sphere, its sides straight
 * (`flatTile`), so one uncut shape draws them all, and the caps are flat discs. */
export function makeSphere(scene: Scene3D, grid: SphereGrid, skin: Segments, colourOf: ColourOf, flat = false): DrawnSphere {
  const THREE = scene.three
  const { abs, attribute, clamp, color, cos, float, Fn, fwidth, length, max, min, mix, normalize, sin, transformNormalToView, varyingProperty, vec2, vec3, positionGeometry, normalGeometry } = THREE.TSL
  const { radius, thickness } = grid
  const halfGap = grid.gap / 2

  // Per tile: its middle meridian, how far apart its sides are, and its ring's two parallels; and its corner radius.
  const cell = attribute<'vec4'>('cell', 'vec4')
  const corner = attribute<'float'>('corner', 'float')
  // Per vertex: how many corner radii it stands out from the tile's inner rectangle.
  const round = attribute<'vec2'>('round', 'vec2')

  const vNormal = varyingProperty('vec3', 'vSphereNormal')
  /** Bent: radians forward of the tile's middle meridian, and toward the left pole from the equator. Flat: metres
   * forward and toward the left pole from the plate's middle. */
  const vPlace = varyingProperty('vec2', 'vSpherePlace')
  /** Bent: how far apart the tile's sides are, its ring's middle parallel and half the ring's width, in radians.
   * Flat: the plate's `wide`, `slope` and `tall`. */
  const vCell = varyingProperty('vec3', 'vSphereCell')
  const vCorner = varyingProperty('float', 'vSphereCorner')
  const vSide = varyingProperty('float', 'vSphereSide')

  const bent = Fn(() => {
    const p = positionGeometry
    const middle = cell.z.add(cell.w).mul(0.5)
    const half = cell.w.sub(cell.z).mul(0.5)
    const lat = middle.add(p.y.mul(2).mul(half.sub(corner.add(halfGap).div(radius)))).add(round.y.mul(corner).div(radius))
    // Metres round the axis per radian at this parallel: a tile is narrower nearer a pole.
    const reach = cos(lat).mul(radius)
    const forward = p.x.mul(2).mul(reach.mul(cell.y).mul(0.5).sub(halfGap).sub(corner)).add(round.x.mul(corner)).div(reach)
    const lon = cell.x.add(forward)
    const out = vec3(cos(lat).mul(sin(lon)), sin(lat), cos(lat).mul(cos(lon)))
    const ahead = vec3(cos(lon), 0, sin(lon).negate())
    const left = vec3(sin(lat).negate().mul(sin(lon)), cos(lat), sin(lat).negate().mul(cos(lon)))
    const n = normalGeometry
    vNormal.assign(ahead.mul(n.x).add(left.mul(n.y)).add(out.mul(n.z)))
    vPlace.assign(vec2(forward, lat))
    vCell.assign(vec3(cell.y, middle, half))
    vCorner.assign(corner)
    vSide.assign(attribute<'float'>('side', 'float'))
    return out.mul(float(radius).sub(p.z.mul(thickness)))
  })()

  // The same tile, not bent: a plate on its cell's four corners (`flatTile`, the same sums).
  const laid = Fn(() => {
    const p = positionGeometry
    const [c, s] = [cos(cell.y.mul(0.5)), sin(cell.y.mul(0.5))]
    // In the plane of the tile's middle meridian: x out from the axis, y along it.
    const low = vec2(cos(cell.z).mul(c), sin(cell.z)).mul(radius)
    const high = vec2(cos(cell.w).mul(c), sin(cell.w)).mul(radius)
    const tall = length(high.sub(low)).mul(0.5)
    const rise = high.sub(low).div(tall.mul(2))
    const [wLow, wHigh] = [cos(cell.z).mul(s).mul(radius), cos(cell.w).mul(s).mul(radius)]
    const wide = wLow.add(wHigh).mul(0.5)
    const slope = wHigh.sub(wLow).div(tall.mul(2))
    const r = max(min(corner, min(tall, min(wLow, wHigh)).sub(halfGap)), 0)
    const y = p.y.mul(2).mul(tall.sub(halfGap).sub(r)).add(round.y.mul(r))
    const x = p.x.mul(2).mul(wide.add(slope.mul(y)).sub(halfGap).sub(r)).add(round.x.mul(r))
    const away = vec3(sin(cell.x), 0, cos(cell.x))
    const ahead = vec3(cos(cell.x), 0, sin(cell.x).negate())
    const left = vec3(away.x.mul(rise.x), rise.y, away.z.mul(rise.x))
    const out = vec3(away.x.mul(rise.y), rise.x.negate(), away.z.mul(rise.y))
    const middle = low.add(high).mul(0.5)
    const n = normalGeometry
    vNormal.assign(ahead.mul(n.x).add(left.mul(n.y)).add(out.mul(n.z)))
    vPlace.assign(vec2(x, y))
    vCell.assign(vec3(wide, slope, tall))
    vCorner.assign(r)
    vSide.assign(attribute<'float'>('side', 'float'))
    return vec3(away.x.mul(middle.x), middle.y, away.z.mul(middle.x)).add(ahead.mul(x)).add(left.mul(y)).sub(out.mul(p.z.mul(thickness)))
  })()

  const look = lookOf(colourOf(skin.swatch))
  /** How much of a pixel is the edge line just inside an outline `distance` metres away (below 0 inside), as the
   * path's tiles draw it: a pixel at the line's inner edge counts by how much of it the line covers. */
  const lineWeight = (distance: Node<'float'>, side: Node<'float'>) => {
    const pixel = max(fwidth(distance), 1e-5).mul(0.5)
    const inside = min(distance.add(pixel), 0)
    const covered = inside.sub(max(distance.sub(pixel), -skin.line))
    return max(clamp(covered.div(max(inside.sub(distance.sub(pixel)), 1e-6)), 0, 1), side)
  }
  type Lined = Material & { colorNode: unknown; roughnessNode: unknown; metalnessNode: unknown; positionNode: unknown; normalNode: unknown }
  /** A material with the swatch's face and edge finishes, mixed by `weight`. */
  const lined = (weight: Node<'float'>) => {
    const material = new THREE.MeshStandardNodeMaterial() as Lined
    material.colorNode = mix(color(new THREE.Color(look.face.colour)), color(new THREE.Color(look.edge.colour)), weight)
    material.roughnessNode = mix(float(look.face.roughness), float(look.edge.roughness), weight)
    material.metalnessNode = mix(float(look.face.metalness), float(look.edge.metalness), weight)
    return material
  }

  // The distance to the tile's rounded outline, per pixel, in metres on the sphere, or on its plate.
  const reach = cos(vPlace.y).mul(radius)
  const qx = flat
    ? vCorner.sub(vCell.x.add(vCell.y.mul(vPlace.y)).sub(halfGap).sub(abs(vPlace.x)))
    : vCorner.sub(reach.mul(vCell.x).mul(0.5).sub(halfGap).sub(abs(vPlace.x).mul(reach)))
  const qy = flat
    ? vCorner.sub(vCell.z.sub(halfGap).sub(abs(vPlace.y)))
    : vCorner.sub(vCell.z.sub(abs(vPlace.y.sub(vCell.y))).mul(radius).sub(halfGap))
  const tiles = lined(lineWeight(length(vec2(max(qx, 0), max(qy, 0))).add(min(max(qx, qy), 0)).sub(vCorner), vSide))
  tiles.positionNode = flat ? laid : bent
  tiles.normalNode = normalize(transformNormalToView(vNormal))

  const caps = lined(lineWeight(attribute<'float'>('rim', 'float').negate(), attribute<'float'>('side', 'float')))

  const object = new THREE.Group()
  object.name = 'sphere'
  const geometries: BufferGeometry[] = []
  let triangles = 0
  const batches = flat ? [{ along: 1, rings: grid.rings.map((_, i) => i), tiles: grid.tiles }] : sphereBatches(grid)
  for (const batch of batches) {
    const shape = sphereTileShape(batch.along, flat ? 1 : grid.across)
    const cells = new Float32Array(4 * batch.tiles)
    const corners = new Float32Array(batch.tiles)
    let at = 0
    for (const ring of batch.rings) {
      for (let tile = 0; tile < grid.rings[ring].tiles; tile++, at++) {
        const c = sphereCell(grid, ring, tile)
        cells.set([c.lon, c.span, c.low, c.high], 4 * at)
        corners[at] = c.corner
      }
    }
    const geometry = new THREE.InstancedBufferGeometry()
    geometry.setIndex(new THREE.BufferAttribute(shape.indices, 1))
    geometry.setAttribute('position', new THREE.BufferAttribute(shape.positions, 3))
    geometry.setAttribute('round', new THREE.BufferAttribute(shape.rounds, 2))
    geometry.setAttribute('normal', new THREE.BufferAttribute(shape.normals, 3))
    geometry.setAttribute('side', new THREE.BufferAttribute(shape.side, 1))
    geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(cells, 4))
    geometry.setAttribute('corner', new THREE.InstancedBufferAttribute(corners, 1))
    geometry.instanceCount = batch.tiles
    // The shape's own positions are not places, so its bounds are given: the sphere's.
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), radius)
    geometries.push(geometry)
    triangles += (shape.indices.length / 3) * batch.tiles
    const mesh = new THREE.Mesh(geometry, tiles)
    mesh.name = flat ? 'sphere tiles, flat' : `sphere tiles in ${batch.along} pieces`
    object.add(mesh)
  }
  for (const [pole, name] of [[1, 'left'], [-1, 'right']] as const) {
    const cap = sphereCap(grid, pole, flat)
    const geometry = new THREE.BufferGeometry()
    geometry.setIndex(new THREE.BufferAttribute(cap.indices, 1))
    geometry.setAttribute('position', new THREE.BufferAttribute(cap.positions, 3))
    geometry.setAttribute('normal', new THREE.BufferAttribute(cap.normals, 3))
    geometry.setAttribute('rim', new THREE.BufferAttribute(cap.rim, 1))
    geometry.setAttribute('side', new THREE.BufferAttribute(cap.side, 1))
    geometry.computeBoundingSphere()
    geometries.push(geometry)
    triangles += cap.indices.length / 3
    const mesh = new THREE.Mesh(geometry, caps)
    mesh.name = `sphere ${name} cap`
    object.add(mesh)
  }

  return {
    object,
    grid,
    count: grid.tiles + 2,
    triangles,
    batches: batches.length,
    flat,
    turn(to) {
      object.quaternion.set(to[0], to[1], to[2], to[3])
    },
    dispose() {
      object.removeFromParent()
      for (const geometry of geometries) geometry.dispose()
      tiles.dispose()
      caps.dispose()
    },
  }
}
