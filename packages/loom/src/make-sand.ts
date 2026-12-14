import type { Material, Node } from 'three/webgpu'
import type { Drawn } from './make.ts'
import { SAND, sandForm, type Sand, type SandField } from './sand.ts'
import type { ColourOf, Scene3D } from './space.ts'

export interface DrawnSand extends Drawn {
  /** Takes another sand's numbers, and another field's, without making anything again: a slider only changes numbers,
   * and the sand's form is worked out again only when its shape changed. False when it cannot, because the sand's
   * surface is drawn another way: then make it again. */
  update(sand: Sand, field?: SandField): boolean
  readonly triangles: number
  /** How many times the sheet is drawn: once as the sand, and once a shell of haze. */
  readonly sheets: number
}

/** Draws sand: dunes in the dark, lit from behind wherever they are seen from, so that light gathers on the crests
 * and thins into the dark above them as grains.
 * The sand is one square sheet, bent into dunes, in rows or in rings: how high each of its corners is, and how it
 * slopes there, is worked out once (`sandForm`) and kept in a texture the GPU reads, a corner a texel. Drawn once it is the sand
 * itself: black, with a few grains of its own colour, and it hides what is behind it. Drawn again `SAND.shells` times,
 * each lifted a little further, it is the haze of grains blown off it, thinner the higher it is (a textured sand's
 * haze is only a glow, `SAND.glowShells` times). Nothing is lit by a
 * lamp. A grain is a pixel that is on or off; how likely it is on is how much haze the eye looks through there, which
 * is most where the view grazes the sand: on a crest and just over it. Lit grains add up, so where they crowd the
 * light's colour burns out toward white.
 * A grain is `grain.size` pixels big at any distance and stays where it is on the sand.
 * With a `field` the first crest runs along the field's line (`SandField`) rather than round a circle. */
export function makeSand(scene: Scene3D, sand: Sand, colourOf: ColourOf, field?: SandField): DrawnSand {
  const THREE = scene.three
  const { Fn, abs, cameraPosition, ceil, clamp, dFdx, dFdy, dot, exp, exp2, float, floor, hash, instanceIndex, ivec2, length, log2, max, min, normalize, positionGeometry, positionWorld, pow, round, sin, smoothstep, sqrt, step, textureLoad, uint, uniform, varyingProperty, vec3, vec4 } = THREE.TSL
  const turn = 2 * Math.PI
  // A sand's numbers are the shader's to read, not written into it: changing one changes a number, and nothing is
  // made again.
  const [range, fall, grainSize, strength] = Array.from({ length: 4 }, () => uniform(0))
  const [lightColour, bodyColour] = [uniform(new THREE.Color()), uniform(new THREE.Color())]
  const half = range.mul(0.5)
  const top = fall.mul(SAND.reach)

  // The sand's form as the GPU holds it: four numbers for each corner of the sheet, as full floats, since a bed lies
  // centimetres under what is on it. Read a texel at a time and never blended, which every GPU can do with floats.
  const side = SAND.cells + 1
  const held = new THREE.DataTexture(sandForm(sand, field), side, side, THREE.RGBAFormat, THREE.FloatType)
  held.magFilter = held.minFilter = THREE.NearestFilter
  held.needsUpdate = true
  const textured = sand.surface === 'texture'
  const count = textured ? SAND.glowShells : SAND.shells
  /** What the form is made from: while none of it changes, the form stands. */
  const shapeOf = (to: Sand, of?: SandField) => [to.range, to.dunes.height, to.dunes.length, to.crests.shape, to.crests.radius, to.crests.wander, to.bed?.width, to.bed?.tilt, of] as const
  let shape = shapeOf(sand, field)
  const set = (to: Sand) => {
    range.value = to.range
    fall.value = Math.max(to.haze.height, 1e-3)
    grainSize.value = to.grain.size
    strength.value = to.light.strength
    lightColour.value.set(colourOf(to.light.swatch))
    bodyColour.value.set(colourOf(to.body))
  }
  set(sand)

  /** Where on the sand a pixel is, in metres from its middle, and how far over it its sheet is lifted. */
  const vPlace = varyingProperty('vec3', 'vSandPlace')
  /** The sand's form at a pixel: how far up from trough to crest it is, how much the edge has flattened it, and its
   * slope along x and y. The dunes are tens of metres long and the sheet's cells are a metre or two, so these are
   * read at the sheet's corners and blended between them, not at every pixel of every shell. */
  const vForm = varyingProperty('vec4', 'vSandForm')
  const placed = (lift: Node<'float'>) => Fn(() => {
    const at = positionGeometry.xy.mul(range)
    // A sheet of fewer cells has its corners on every second, or every fourth, of the form's.
    const form = textureLoad(held, ivec2(round(positionGeometry.xy.add(0.5).mul(SAND.cells))))
    vPlace.assign(vec3(at, lift))
    vForm.assign(vec4(form.y, float(1).sub(smoothstep(SAND.edge, 1, length(at).div(half))), form.z, form.w))
    return vec3(at, form.x.add(lift))
  })()

  /** 1 where the pixel holds a grain, which it does `share` of the time; 0 elsewhere. `sheet` tells the sheets apart. */
  const grain = (share: Node<'float'>, sheet: Node<'uint'>): Node<'float'> => {
    // A grain's cell is the size a pixel sees there, in whole doublings, so that it stays put on the sand.
    const seen = min(length(dFdx(positionWorld)), length(dFdy(positionWorld))).mul(grainSize)
    const cell = exp2(ceil(log2(max(seen, 1e-4))))
    const [x, y] = [floor(vPlace.x.add(range).div(cell)).toUint(), floor(vPlace.y.add(range).div(cell)).toUint()]
    const seed = x.mul(uint(1664525)).add(y).mul(uint(22695477)).add(sheet.mul(uint(1013904223))).add(floor(log2(cell).add(64)).toUint().mul(uint(69069)))
    return step(hash(seed), share)
  }
  /** A textured sand's surface at a pixel, round 1: the wind's ripples, lighter on one side and darker on the other,
   * and grains that differ a little from one to the next. All of it is worked out from where the pixel is on the
   * sand, so it is the same sand at any size, and it stays put. */
  const texturedBy = Fn(() => {
    const r = SAND.ripple
    const at = vPlace.xy
    const bend = sin(at.x.mul(0.11).add(sin(at.y.mul(0.07)).mul(2))).add(sin(at.y.mul(0.13).add(at.x.mul(0.05)))).mul(r.bend)
    const wave = sin(at.x.mul(r.wind.x).add(at.y.mul(r.wind.y)).add(bend).mul(turn / r.length))
    // Ripples smaller than a pixel would shimmer, so they fade out with distance.
    const seen = min(length(dFdx(positionWorld)), length(dFdy(positionWorld)))
    const shown = float(1).sub(smoothstep(r.length * 0.12, r.length * 0.45, seen))
    const cell = exp2(ceil(log2(max(seen.mul(grainSize), 1e-4))))
    const [x, y] = [floor(at.x.add(range).div(cell)).toUint(), floor(at.y.add(range).div(cell)).toUint()]
    const speck = hash(x.mul(uint(1664525)).add(y).mul(uint(22695477)).add(floor(log2(cell).add(64)).toUint().mul(uint(69069))))
    return wave.mul(shown).mul(r.depth).add(1).mul(speck.sub(0.5).mul(r.grain).add(1))
  })()

  type Unlit = Material & { colorNode: unknown; positionNode: unknown }
  const flat = (colour: Node, position: Node) => {
    const material = new THREE.MeshBasicNodeMaterial() as Unlit
    material.colorNode = colour
    material.positionNode = position
    return material
  }

  const fade = vForm.y
  /** Grains leave the crests, not the troughs: how much of the haze a place gives off. */
  const blown = pow(clamp(vForm.x, 0, 1), SAND.crest)
  /** How steeply the view meets the sand at a pixel: 0 grazing it, 1 straight onto it. */
  const meets = Fn(() => {
    const out = normalize(vec3(vForm.z.negate(), vForm.w.negate(), 1))
    return abs(dot(out, normalize(cameraPosition.sub(positionWorld))))
  })()
  const light = lightColour.mul(SAND.gain)

  // The sand itself: dark, with grains of its own colour, most on the crests and fewer toward the edge; and the light
  // that spills over a crest onto the slope under it, strongest where the view grazes the slope.
  // As grains, each is a share of the pixels lit; as a texture, the same shares are how bright every pixel is.
  const ownShare = fade.mul(blown.mul(1 - SAND.body.trough).add(SAND.body.trough)).mul(SAND.body.share)
  const spiltShare = clamp(pow(float(1).sub(meets), SAND.spill.fall).mul(blown).mul(fade).mul(strength).mul(SAND.spill.share), 0, 1)
  const own = textured ? ownShare.mul(texturedBy) : grain(ownShare, uint(0))
  /** A textured sand's light all over it: none in the troughs, most on a crest the view grazes. */
  const litShare = vForm.x.mul(vForm.x).mul(fade).mul(strength).mul(float(1).sub(meets).pow(2).mul(SAND.lit.grazed).add(SAND.lit.crest))
  const spilt = textured ? spiltShare.add(litShare).mul(texturedBy) : grain(spiltShare, uint(count + 1))
  const body = flat(bodyColour.mul(SAND.body.gain).mul(own).add(light.mul(spilt)), placed(float(0)))

  // The haze: shell k of n is lifted top × ((k + ½) / n)², so the shells are closest together just over the sand.
  const along = instanceIndex.toFloat().add(0.5).div(count)
  const lifted = placed(along.mul(along).mul(top))
  const share = Fn(() => {
    const lift = vPlace.z
    const k = sqrt(lift.div(top))
    // How thick a layer of haze this shell stands for, and how much haze there is at its height.
    const thick = k.mul(top).mul(2 / count)
    const there = exp(lift.div(fall).negate()).div(fall)
    // The camera does not stand in the haze: what is nearer than `SAND.near` metres thins to nothing.
    const near = smoothstep(SAND.near * 0.25, SAND.near, length(cameraPosition.sub(positionWorld)))
    // A grazing view passes through more of the layer.
    return clamp(there.mul(thick).mul(strength).mul(SAND.density).mul(fade).mul(blown).mul(near).div(max(meets, 1 / SAND.grazing)), 0, 1)
  })()
  const sheet = sqrt(vPlace.z.div(top)).mul(count).toUint().add(uint(1))
  const haze = flat(light.mul(grain(share, sheet)), lifted)
  haze.transparent = true
  haze.blending = THREE.AdditiveBlending
  haze.depthWrite = false
  haze.side = THREE.DoubleSide

  // One sheet a metre across, stretched to the sand's range on the GPU. A glow may have a coarser sheet of its own.
  const geometry = new THREE.PlaneGeometry(1, 1, SAND.cells, SAND.cells)
  const hazeCells = textured ? SAND.glowCells : SAND.cells
  const hazeGeometry = hazeCells === SAND.cells ? geometry : new THREE.PlaneGeometry(1, 1, hazeCells, hazeCells)
  const object = new THREE.Group()
  object.name = sand.id
  const ground = new THREE.Mesh(geometry, body)
  ground.name = `${sand.id} sand`
  const shells = new THREE.InstancedMesh(hazeGeometry, haze, count)
  shells.name = `${sand.id} haze`
  // The sheet is bent on the GPU, so its bounds here are not where it is drawn.
  ground.frustumCulled = false
  shells.frustumCulled = false
  object.add(ground, shells)

  return {
    object,
    triangles: 2 * (SAND.cells * SAND.cells + hazeCells * hazeCells * count),
    sheets: count + 1,
    update(to, of) {
      if ((to.surface === 'texture') !== textured) return false
      const next = shapeOf(to, of)
      if (next.some((value, i) => value !== shape[i])) {
        sandForm(to, of, SAND.cells, held.image.data as Float32Array)
        held.needsUpdate = true
        shape = next
      }
      set(to)
      return true
    },
    dispose() {
      object.removeFromParent()
      shells.dispose()
      geometry.dispose()
      if (hazeGeometry !== geometry) hazeGeometry.dispose()
      body.dispose()
      haze.dispose()
      held.dispose()
    },
  }
}
