import type { DataTexture, InstancedBufferGeometry, Material, Mesh, Node } from 'three/webgpu'
import type { Drawn } from './make.ts'
import type { Segments } from './skin.ts'
import type { ColourOf, Scene3D } from './space.ts'
import type { Along } from './surface.ts'
import { FRAME_ROW, batchBounds, packFrames, tileBatches, tileGrid, tileShape, tileSize, type TileGrid } from './tiles.ts'

/** What tiles can show besides lying still: trials of what tiles make possible, not design decisions. */
export const TILE_EFFECTS = ['none', 'build', 'lift', 'fade'] as const

export type TileEffect = (typeof TILE_EFFECTS)[number]

/** The trials' numbers, provisional. `build`: each row rises `depth` metres from below into place over `rise`
 * seconds, the rows `spread` seconds apart from the first to the last in sight, `lanes` seconds apart across.
 * `lift`: tiles within `reach` metres along the path of the rider rise up to `height` metres toward it. `fade`: tiles
 * fade into the ground's colour from `from` to `to` metres along the path from the rider. */
export const TILE_EFFECT = {
  build: { rise: 0.5, spread: 1, lanes: 0.04, depth: 6 },
  lift: { reach: 25, height: 0.8 },
  fade: { from: 80, to: 220 },
} as const

export interface TilesOptions {
  readonly width: number
  readonly thickness: number
  readonly skin: Segments
  /** The colour role far tiles fade into: the ground's. */
  readonly ground: string
}

export interface DrawnTiles extends Drawn {
  readonly grid: TileGrid
  readonly count: number
  readonly triangles: number
  readonly batches: number
  /** Plays an effect, or with 'none' shows the tiles at rest. Under reduced motion `build` shows its end and `lift`
   * shows nothing. `from` is where along the ride the build starts, and `reach` how far ahead it is seen, in metres. */
  play(effect: TileEffect, options?: { readonly reduced?: boolean; readonly from?: number; readonly reach?: number }): void
  /** Where the rider is along the ride, in metres: lifting and fading follow it. */
  ride(s: number): void
  /** Moves a timed effect on to `seconds` (any clock); whether it is still moving. */
  step(seconds: number): boolean
}

/** Draws a surface as tiles, one a cell: one tile's shape, drawn once a cell and bent onto the surface on the GPU.
 * The surface's frames are sampled at most every half metre into a float texture; each vertex, at (s, across, above)
 * from its tile's cell, is placed between the two frames either side of its s, and its normal bent the same way, so
 * tiles follow bends, leans and twists with no gaps or squeezing. Tiles are drawn ten rows at a time, each batch with
 * bounds worked out from the bent tiles, so batches out of sight are not drawn. The tiles look like the skin's
 * segments (option B): the face colour with an edge line inside each tile's rounded outline, on the top and the
 * underside alike (a Möbius strip is ridden on both); the sides in the edge colour. Effects run on uniforms only. */
export function makeTiles(scene: Scene3D, surface: Along, options: TilesOptions, colourOf: ColourOf): DrawnTiles {
  const THREE = scene.three
  const { attribute, abs, clamp, color, cos, cross, float, floor, Fn, fwidth, int, ivec2, length, max, min, mix, mod, normalize, output, select, smoothstep, textureLoad, transformNormalToView, uniform, varyingProperty, vec2, vec3, vec4, positionGeometry, normalGeometry } = THREE.TSL
  const { skin } = options
  const grid = tileGrid(surface, options, skin)
  const packed = packFrames(surface)
  const shape = tileShape(grid, skin.cornerRadius)

  const frames: DataTexture = new THREE.DataTexture(packed.data, packed.width, packed.height, THREE.RGBAFormat, THREE.FloatType)
  frames.minFilter = frames.magFilter = THREE.NearestFilter
  frames.generateMipmaps = false
  frames.needsUpdate = true

  const u = {
    rider: uniform(0),
    side: uniform(1),
    clock: uniform(0),
    from: uniform(0),
    reach: uniform(surface.length),
    build: uniform(0),
    lift: uniform(0),
    fade: uniform(0),
  }
  const L = float(surface.length)
  const closed = surface.closed
  /** The distance from `a` to `b` along the path: on a loop the shorter way round, + ahead. */
  const along = (a: Node<'float'>, b: Node<'float'>) => {
    const d = b.sub(a)
    return closed ? mod(d.add(L.mul(0.5)), L).sub(L.mul(0.5)) : d
  }

  // Per tile: its cell, and its effects' own values.
  const segment = attribute<'float'>('segment', 'float')
  const lane = attribute<'float'>('lane', 'float')
  const ownLift = attribute<'float'>('lift', 'float')
  const delay = attribute<'float'>('delay', 'float')
  const ownScale = attribute<'float'>('scale', 'float')

  const vNormal = varyingProperty('vec3', 'vTileNormal')
  const vLocal = varyingProperty('vec2', 'vTileLocal')
  const vStretch = varyingProperty('float', 'vTileStretch')
  const vSide = varyingProperty('float', 'vTileSide')
  const vFade = varyingProperty('float', 'vTileFade')

  const h = float(packed.step)
  const last = float(packed.count - 2)
  /** Row `r` (0 where, 1 left, 2 up) of frame `k`. */
  const texel = (k: Node<'float'>, r: number) => {
    const block = floor(k.div(FRAME_ROW))
    return textureLoad(frames, ivec2(int(k.sub(block.mul(FRAME_ROW))), int(block.mul(3).add(r)))).xyz
  }

  const top = grid.top
  const middle = top - grid.thickness / 2
  const { rise, spread, lanes: laneStep, depth } = TILE_EFFECT.build
  const { reach: liftReach, height: liftHeight } = TILE_EFFECT.lift

  const bent = Fn(() => {
    const centreS = segment.add(0.5).mul(grid.long)
    const centreAcross = float(grid.width / 2).sub(lane.add(0.5).mul(grid.wide))
    const fromRider = along(u.rider, centreS)
    // Build: each row rises from below once its turn comes, growing as it starts.
    const ahead = clamp(closed ? mod(centreS.sub(u.from), L) : centreS.sub(u.from), 0, u.reach).div(u.reach)
    const risen = clamp(u.clock.sub(delay).sub(ahead.mul(spread)).div(rise), 0, 1)
    const eased = float(1).sub(float(1).sub(risen).pow(3))
    const building = u.build.greaterThan(0.5)
    const grown = select(building, smoothstep(0, 0.4, risen), float(1))
    const sunk = select(building, float(1).sub(eased).mul(-depth), float(0))
    // Lift: a raised-cosine bump round the rider, toward the face it rides.
    const near = clamp(abs(fromRider).div(liftReach), 0, 1)
    const bump = cos(near.mul(Math.PI)).add(1).mul(0.5).mul(liftHeight).mul(u.lift).mul(u.side)
    const scale = ownScale.mul(grown)
    const p = positionGeometry
    const s = centreS.add(p.x.mul(scale))
    const across = centreAcross.add(p.y.mul(scale))
    const above = float(middle).add(p.z.sub(middle).mul(scale)).add(ownLift).add(sunk).add(bump)

    // The two frames either side of s, and where s lies between them.
    const k = clamp(floor(s.div(h)), 0, last)
    const t = s.div(h).sub(k)
    const [at0, left0, up0] = [texel(k, 0), texel(k, 1), texel(k, 2)]
    const k1 = k.add(1)
    const [at1, left1, up1] = [texel(k1, 0), texel(k1, 1), texel(k1, 2)]
    const [forward0, forward1] = [cross(left0, up0), cross(left1, up1)]
    const [t2, t3] = [t.mul(t), t.mul(t).mul(t)]
    const at = at0.mul(t3.mul(2).sub(t2.mul(3)).add(1))
      .add(forward0.mul(t3.sub(t2.mul(2)).add(t).mul(h)))
      .add(at1.mul(t3.mul(-2).add(t2.mul(3))))
      .add(forward1.mul(t3.sub(t2).mul(h)))
    const left = normalize(mix(left0, left1, t))
    const up = normalize(mix(up0, up1, t))
    // How fast the point moves per metre of s; with left and up, the bend's columns. A normal goes through their
    // cofactors.
    const turningLeft = left1.sub(left0).div(h)
    const turningUp = up1.sub(up0).div(h)
    const forward = cross(left, up)
    const alongS = forward.add(turningLeft.mul(across)).add(turningUp.mul(above))
    const n = normalGeometry
    vNormal.assign(normalize(cross(left, up).mul(n.x).add(cross(up, alongS).mul(n.y)).add(cross(alongS, left).mul(n.z))))
    vLocal.assign(vec2(p.x, p.y))
    vStretch.assign(length(forward.add(turningLeft.mul(across)).add(turningUp.mul(top))))
    vSide.assign(attribute<'float'>('side', 'float'))
    vFade.assign(smoothstep(TILE_EFFECT.fade.from, TILE_EFFECT.fade.to, abs(fromRider)).mul(u.fade))
    return at.add(left.mul(across)).add(up.mul(above))
  })()

  // The face colour with the edge line just inside the tile's rounded outline, worked out per pixel in metres on the
  // surface as the strip's skin is; a pixel at the line's inner edge is coloured by how much of it the line covers.
  const tile = tileSize(grid)
  const tileLong = vStretch.mul(tile.long)
  const r = min(float(skin.cornerRadius), min(tileLong.mul(0.5), float(tile.wide / 2)))
  const qx = abs(vLocal.x.mul(vStretch)).sub(tileLong.mul(0.5).sub(r))
  const qy = abs(vLocal.y).sub(float(tile.wide / 2).sub(r))
  const distance = length(vec2(max(qx, 0), max(qy, 0))).add(min(max(qx, qy), 0)).sub(r)
  const pixel = max(fwidth(distance), 1e-5).mul(0.5)
  const inside = min(distance.add(pixel), 0)
  const covered = inside.sub(max(distance.sub(pixel), -skin.line))
  const edge = max(clamp(covered.div(max(inside.sub(distance.sub(pixel)), 1e-6)), 0, 1), vSide)

  const material: Material & { colorNode: unknown; positionNode: unknown; normalNode: unknown; outputNode: unknown } = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 })
  material.positionNode = bent
  material.normalNode = normalize(transformNormalToView(vNormal))
  material.colorNode = mix(color(new THREE.Color(colourOf(skin.face))), color(new THREE.Color(colourOf(skin.edge))), edge)
  material.outputNode = vec4(mix(output.rgb, color(new THREE.Color(colourOf(options.ground))), vFade), output.a)

  // One geometry's shape, shared by every batch; each batch has its own tiles and bounds.
  const shared = {
    position: new THREE.BufferAttribute(shape.positions, 3),
    normal: new THREE.BufferAttribute(shape.normals, 3),
    side: new THREE.BufferAttribute(shape.side, 1),
    index: new THREE.BufferAttribute(shape.indices, 1),
  }
  const reachLow = grid.top - grid.thickness - TILE_EFFECT.build.depth
  const reachHigh = grid.top + TILE_EFFECT.lift.height
  const object = new THREE.Group()
  object.name = 'tiles'
  const geometries: InstancedBufferGeometry[] = []
  for (const { from, to } of tileBatches(grid)) {
    const count = (to - from) * grid.lanes
    const values = { segment: new Float32Array(count), lane: new Float32Array(count), lift: new Float32Array(count), delay: new Float32Array(count), scale: new Float32Array(count) }
    for (let i = 0; i < count; i++) {
      const laneOf = i % grid.lanes
      values.segment[i] = from + Math.floor(i / grid.lanes)
      values.lane[i] = laneOf
      values.delay[i] = laneOf * laneStep
      values.scale[i] = 1
    }
    const geometry = new THREE.InstancedBufferGeometry()
    geometry.setIndex(shared.index)
    geometry.setAttribute('position', shared.position)
    geometry.setAttribute('normal', shared.normal)
    geometry.setAttribute('side', shared.side)
    for (const [name, array] of Object.entries(values)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(array, 1))
    geometry.instanceCount = count
    const bounds = batchBounds(packed, grid, from, to, reachLow, reachHigh)
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(bounds.centre.x, bounds.centre.y, bounds.centre.z), bounds.radius)
    geometries.push(geometry)
    const mesh: Mesh = new THREE.Mesh(geometry, material)
    mesh.name = `tiles ${from} to ${to}`
    object.add(mesh)
  }

  let started: number | null = null
  let moving = false
  const total = spread + rise + laneStep * (grid.lanes - 1)
  return {
    object,
    grid,
    count: grid.segments * grid.lanes,
    triangles: (shape.indices.length / 3) * grid.segments * grid.lanes,
    batches: geometries.length,
    play(effect, { reduced = false, from = 0, reach = surface.length } = {}) {
      u.build.value = effect === 'build' && !reduced ? 1 : 0
      u.lift.value = effect === 'lift' && !reduced ? 1 : 0
      u.fade.value = effect === 'fade' ? 1 : 0
      u.from.value = from
      u.reach.value = Math.max(1, Math.min(reach, surface.length))
      u.clock.value = 0
      started = null
      moving = u.build.value === 1
    },
    ride(s) {
      u.rider.value = s
      // On a surface that comes back swapped, every other lap rides the underside.
      const lap = surface.closed && surface.length > 0 ? Math.floor(s / surface.length) : 0
      u.side.value = surface.swaps && Math.abs(lap) % 2 === 1 ? -1 : 1
    },
    step(seconds) {
      if (!moving) return false
      if (started === null) started = seconds
      u.clock.value = seconds - started
      moving = u.clock.value < total
      if (!moving) u.build.value = 0
      return moving
    },
    dispose() {
      object.removeFromParent()
      for (const geometry of geometries) geometry.dispose()
      frames.dispose()
      material.dispose()
    },
  }
}
