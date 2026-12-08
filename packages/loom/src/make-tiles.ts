import type { DataTexture, InstancedBufferAttribute, InstancedBufferGeometry, Material, Mesh, Node } from 'three/webgpu'
import { ACTIVE, activeTargets, easeToward, presence, type Active } from './active.ts'
import { lookOf } from './look.ts'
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
  /** Lay each tile flat, a plate on the chord between its ends, rather than bent along the path: a trial. */
  readonly flat?: boolean
}

export interface DrawnTiles extends Drawn {
  readonly grid: TileGrid
  readonly count: number
  readonly triangles: number
  readonly batches: number
  /** Plays an effect, or with 'none' shows the tiles at rest. Under reduced motion `build` shows its end and `lift`
   * shows nothing. `from` is where along the ride the build starts, and `reach` how far ahead it is seen, in metres;
   * `rise` and `spread` are the build's seconds, when they are not `TILE_EFFECT.build`'s. */
  play(effect: TileEffect, options?: { readonly reduced?: boolean; readonly from?: number; readonly reach?: number; readonly rise?: number; readonly spread?: number }): void
  /** Where the rider is along the ride, in metres: lifting and fading follow it. */
  ride(s: number): void
  /** Moves a timed effect, and the active state's easing, on to `seconds` (any clock); whether either is still moving. */
  step(seconds: number): boolean
  /** Makes a tile and the tiles in its range active (`ACTIVE`'s rules), or with null none. They ease there as `step`
   * is called; under reduced motion they are there at once. */
  activate(active: Active | null, options?: { readonly reduced?: boolean }): void
  /** How high a segment's tiles stand now over where they lie, in metres, as the active state has raised them. */
  heightOf(segment: number): number
  /** Where the viewer's focus is along the path, in metres: the active state shows as much as the focus is near the
   * active tile (`presence`). With null, all of it, as when the whole path is seen from outside. */
  watch(s: number | null): void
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
  const { attribute, abs, clamp, color, cos, cross, dot, float, floor, Fn, fwidth, int, ivec2, length, max, min, mix, mod, normalize, output, select, smoothstep, textureLoad, transformNormalToView, uniform, varyingProperty, vec2, vec3, vec4, positionGeometry, normalGeometry } = THREE.TSL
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
    rise: uniform(TILE_EFFECT.build.rise as number),
    spread: uniform(TILE_EFFECT.build.spread as number),
    build: uniform(0),
    lift: uniform(0),
    fade: uniform(0),
    activeHeight: uniform(0),
    presence: uniform(1),
    activeGlow: uniform(0),
    glowColour: uniform(new THREE.Color()),
    activeFace: uniform(new THREE.Color()),
    activeEdge: uniform(new THREE.Color()),
  }
  const L = float(surface.length)
  const closed = surface.closed
  /** The distance from `a` to `b` along the path: on a loop the shorter way round, + ahead. */
  const along = (a: Node<'float'>, b: Node<'float'>) => {
    const d = b.sub(a)
    return closed ? mod(d.add(L.mul(0.5)), L).sub(L.mul(0.5)) : d
  }

  // Per tile, packed in two buffers, since a draw may read at most 8 (WebGPU): `cell` holds what never changes (its
  // segment, its lane, its build delay and its scale), `raise` what moves (its own lift, and the active state's
  // intensity, eased, and how far it has taken the active look).
  const cell = attribute<'vec4'>('cell', 'vec4')
  const raise = attribute<'vec3'>('raise', 'vec3')
  const [segment, lane, delay, ownScale] = [cell.x, cell.y, cell.z, cell.w]
  const [ownLift, glow, chosen] = [raise.x, raise.y, raise.z]
  const vChosen = varyingProperty('float', 'vTileChosen')
  const vGlow = varyingProperty('float', 'vTileGlow')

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
  const { lanes: laneStep, depth } = TILE_EFFECT.build
  const { reach: liftReach, height: liftHeight } = TILE_EFFECT.lift

  const bent = Fn(() => {
    const centreS = segment.add(0.5).mul(grid.long)
    const centreAcross = float(grid.width / 2).sub(lane.add(0.5).mul(grid.wide))
    const fromRider = along(u.rider, centreS)
    // Build: each row rises from below once its turn comes, growing as it starts.
    const ahead = clamp(closed ? mod(centreS.sub(u.from), L) : centreS.sub(u.from), 0, u.reach).div(u.reach)
    const risen = clamp(u.clock.sub(delay).sub(ahead.mul(u.spread)).div(u.rise), 0, 1)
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
    const raised = glow.mul(u.activeHeight).mul(u.presence).mul(u.side)
    const above = float(middle).add(p.z.sub(middle).mul(scale)).add(ownLift).add(sunk).add(bump).add(raised)
    vChosen.assign(chosen.mul(u.presence))
    vGlow.assign(glow.mul(u.presence).mul(u.activeGlow))

    // The two frames either side of a place along the path, and where it lies between them.
    const sample = (at: Node<'float'>) => {
      const k = clamp(floor(at.div(h)), 0, last)
      const t = at.div(h).sub(k)
      const [at0, left0, up0] = [texel(k, 0), texel(k, 1), texel(k, 2)]
      const k1 = k.add(1)
      const [at1, left1, up1] = [texel(k1, 0), texel(k1, 1), texel(k1, 2)]
      const [forward0, forward1] = [cross(left0, up0), cross(left1, up1)]
      const [t2, t3] = [t.mul(t), t.mul(t).mul(t)]
      const where = at0.mul(t3.mul(2).sub(t2.mul(3)).add(1))
        .add(forward0.mul(t3.sub(t2.mul(2)).add(t).mul(h)))
        .add(at1.mul(t3.mul(-2).add(t2.mul(3))))
        .add(forward1.mul(t3.sub(t2).mul(h)))
      return { at: where, left: normalize(mix(left0, left1, t)), up: normalize(mix(up0, up1, t)), left0, left1, up0, up1 }
    }
    const n = normalGeometry
    vLocal.assign(vec2(p.x, p.y))
    vSide.assign(attribute<'float'>('side', 'float'))
    vFade.assign(smoothstep(TILE_EFFECT.fade.from, TILE_EFFECT.fade.to, abs(fromRider)).mul(u.fade))

    if (options.flat) {
      // A plate on the chord between the tile's two ends, at its lane, tilted by their ups averaged: no bend.
      const half = float(tileSize(grid).long / 2)
      const [a, b] = [sample(centreS.sub(half)), sample(centreS.add(half))]
      const [start, end] = [a.at.add(a.left.mul(centreAcross)), b.at.add(b.left.mul(centreAcross))]
      const chord = end.sub(start)
      const onward = normalize(chord)
      const lifted = normalize(a.up.add(b.up))
      const upright = normalize(lifted.sub(onward.mul(dot(lifted, onward))))
      const aside = cross(upright, onward)
      const stretch = length(chord).div(half.mul(2))
      vNormal.assign(normalize(onward.mul(n.x).add(aside.mul(n.y)).add(upright.mul(n.z))))
      vStretch.assign(stretch)
      return start.add(end).mul(0.5).add(onward.mul(p.x.mul(scale).mul(stretch))).add(aside.mul(p.y.mul(scale))).add(upright.mul(above))
    }

    const { at, left, up, left0, left1, up0, up1 } = sample(s)
    // How fast the point moves per metre of s; with left and up, the bend's columns. A normal goes through their
    // cofactors.
    const turningLeft = left1.sub(left0).div(h)
    const turningUp = up1.sub(up0).div(h)
    const forward = cross(left, up)
    const alongS = forward.add(turningLeft.mul(across)).add(turningUp.mul(above))
    vNormal.assign(normalize(cross(left, up).mul(n.x).add(cross(up, alongS).mul(n.y)).add(cross(alongS, left).mul(n.z))))
    vStretch.assign(length(forward.add(turningLeft.mul(across)).add(turningUp.mul(top))))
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

  // Face and edge take the finishes the swatch's look gives them, mixed by the same coverage as their colours.
  const look = lookOf(colourOf(skin.swatch))
  const material: Material & { colorNode: unknown; roughnessNode: unknown; metalnessNode: unknown; positionNode: unknown; normalNode: unknown; outputNode: unknown } = new THREE.MeshStandardNodeMaterial()
  material.positionNode = bent
  material.normalNode = normalize(transformNormalToView(vNormal))
  // A tile in the active range takes the active swatch's look, face and edge alike, as far as it has eased there.
  material.colorNode = mix(
    mix(color(new THREE.Color(look.face.colour)), color(new THREE.Color(look.edge.colour)), edge),
    mix(u.activeFace, u.activeEdge, edge),
    vChosen,
  )
  // The border, its sides included, glows by the tile's intensity in the active state; the face never does.
  ;(material as unknown as { emissiveNode: unknown }).emissiveNode = u.glowColour.mul(edge.mul(vGlow))
  material.roughnessNode = mix(float(look.face.roughness), float(look.edge.roughness), edge)
  material.metalnessNode = mix(float(look.face.metalness), float(look.edge.metalness), edge)
  material.outputNode = vec4(mix(output.rgb, color(new THREE.Color(colourOf(options.ground))), vFade), output.a)

  // One geometry's shape, shared by every batch; each batch has its own tiles and bounds.
  const shared = {
    position: new THREE.BufferAttribute(shape.positions, 3),
    normal: new THREE.BufferAttribute(shape.normals, 3),
    side: new THREE.BufferAttribute(shape.side, 1),
    index: new THREE.BufferAttribute(shape.indices, 1),
  }
  const reachLow = grid.top - grid.thickness - TILE_EFFECT.build.depth
  const reachHigh = grid.top + Math.max(TILE_EFFECT.lift.height, ACTIVE.highest)
  const object = new THREE.Group()
  object.name = 'tiles'
  const geometries: InstancedBufferGeometry[] = []
  /** Each batch's active-state attributes, to write as they ease. */
  const activeParts: { from: number; raise: InstancedBufferAttribute }[] = []
  for (const { from, to } of tileBatches(grid)) {
    const count = (to - from) * grid.lanes
    const cells = new Float32Array(4 * count)
    const raises = new Float32Array(3 * count)
    for (let i = 0; i < count; i++) {
      const laneOf = i % grid.lanes
      cells.set([from + Math.floor(i / grid.lanes), laneOf, laneOf * laneStep, 1], 4 * i)
    }
    const geometry = new THREE.InstancedBufferGeometry()
    geometry.setIndex(shared.index)
    geometry.setAttribute('position', shared.position)
    geometry.setAttribute('normal', shared.normal)
    geometry.setAttribute('side', shared.side)
    geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(cells, 4))
    const raised = new THREE.InstancedBufferAttribute(raises, 3)
    geometry.setAttribute('raise', raised)
    activeParts.push({ from, raise: raised })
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

  // The active state per segment: where each is now, and where it is going.
  const shown = { lift: new Float32Array(grid.segments), chosen: new Float32Array(grid.segments) }
  let aimed = activeTargets(grid.segments, closed, null)
  let current: Active | null = null
  let focus: number | null = null
  const updatePresence = () => {
    if (!current || focus === null) {
      u.presence.value = 1
      return
    }
    const middle = (Math.round(current.tile) + 0.5) * grid.long
    let apart = focus - middle
    if (closed) apart = ((((apart % surface.length) + surface.length * 1.5) % surface.length)) - surface.length / 2
    u.presence.value = presence(apart)
  }
  let easing = false
  let easedAt: number | null = null
  const writeActive = () => {
    for (const part of activeParts) {
      const values = part.raise.array as Float32Array
      for (let i = 0; i < values.length / 3; i++) {
        const k = part.from + Math.floor(i / grid.lanes)
        values[3 * i + 1] = shown.lift[k]
        values[3 * i + 2] = shown.chosen[k]
      }
      part.raise.needsUpdate = true
    }
  }
  const easeActive = (dt: number) => {
    let still = false
    for (let k = 0; k < grid.segments; k++) {
      for (const key of ['lift', 'chosen'] as const) {
        const next = easeToward(shown[key][k], aimed[key][k], dt)
        shown[key][k] = Math.abs(next - aimed[key][k]) < 1e-3 ? aimed[key][k] : next
        if (shown[key][k] !== aimed[key][k]) still = true
      }
    }
    writeActive()
    return still
  }
  return {
    object,
    grid,
    count: grid.segments * grid.lanes,
    triangles: (shape.indices.length / 3) * grid.segments * grid.lanes,
    batches: geometries.length,
    play(effect, { reduced = false, from = 0, reach = surface.length, rise = TILE_EFFECT.build.rise, spread = TILE_EFFECT.build.spread } = {}) {
      u.rise.value = Math.max(0.01, rise)
      u.spread.value = Math.max(0, spread)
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
      if (easing) {
        const dt = easedAt === null ? 1 / 60 : Math.min(Math.max(seconds - easedAt, 0), 0.1)
        easedAt = seconds
        easing = easeActive(dt)
        if (!easing) easedAt = null
      }
      if (!moving) return easing
      if (started === null) started = seconds
      u.clock.value = seconds - started
      moving = u.clock.value < u.spread.value + u.rise.value + laneStep * (grid.lanes - 1)
      if (!moving) u.build.value = 0
      return moving || easing
    },
    activate(active, { reduced = false } = {}) {
      aimed = activeTargets(grid.segments, closed, active)
      current = active
      updatePresence()
      if (active) {
        const look = lookOf(colourOf(active.swatch))
        u.activeFace.value.set(look.face.colour)
        u.activeEdge.value.set(look.edge.colour)
        u.glowColour.value.set(look.glow)
        u.activeGlow.value = Math.min(1, Math.max(0, active.glow ?? 0))
        u.activeHeight.value = Math.min(Math.max(active.height, 0), ACTIVE.highest)
      }
      if (reduced) {
        shown.lift.set(aimed.lift)
        shown.chosen.set(aimed.chosen)
        writeActive()
        easing = false
        easedAt = null
        return
      }
      easing = true
    },
    heightOf(segment) {
      const k = closed ? ((Math.round(segment) % grid.segments) + grid.segments) % grid.segments : Math.round(segment)
      return (shown.lift[k] ?? 0) * u.activeHeight.value * u.presence.value
    },
    watch(s) {
      focus = s
      updatePresence()
    },
    dispose() {
      object.removeFromParent()
      for (const geometry of geometries) geometry.dispose()
      frames.dispose()
      material.dispose()
    },
  }
}
