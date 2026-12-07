import type { Material, Node } from 'three/webgpu'
import type { Drawn } from './make.ts'
import { SAND, type Sand } from './sand.ts'
import type { ColourOf, Scene3D } from './space.ts'

export interface DrawnSand extends Drawn {
  readonly triangles: number
  /** How many times the sheet is drawn: once as the sand, and once a shell of haze. */
  readonly sheets: number
}

/** Draws sand: dunes in the dark, lit from behind wherever they are seen from, so that light gathers on the crests
 * and thins into the dark above them as grains.
 * The sand is one square sheet, bent into dunes on the GPU (`sandHeight`, the same sums). Drawn once it is the sand
 * itself: black, with a few grains of its own colour, and it hides what is behind it. Drawn again `SAND.shells` times,
 * each lifted a little further, it is the haze of grains blown off it, thinner the higher it is. Nothing is lit by a
 * lamp. A grain is a pixel that is on or off; how likely it is on is how much haze the eye looks through there, which
 * is most where the view grazes the sand: on a crest and just over it. Lit grains add up, so where they crowd the
 * light's colour burns out toward white.
 * A grain is `grain.size` pixels big at any distance and stays where it is on the sand. */
export function makeSand(scene: Scene3D, sand: Sand, colourOf: ColourOf): DrawnSand {
  const THREE = scene.three
  const { Fn, abs, cameraPosition, ceil, clamp, color, dFdx, dFdy, dot, exp, exp2, float, floor, hash, instanceIndex, length, log2, max, min, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, sqrt, step, uint, varyingProperty, vec2, vec3 } = THREE.TSL
  const turn = 2 * Math.PI
  const [high, apart, half] = [sand.dunes.height, Math.max(sand.dunes.length, 1e-3), sand.range / 2]
  const fall = Math.max(sand.haze.height, 1e-3)
  const top = fall * SAND.reach

  /** How far up between trough (0) and crest (1) the sand is at a place, before the edge flattens it. */
  const crestAt = (at: Node<'vec2'>): Node<'float'> => {
    const [u, v] = [at.x.div(apart), at.y.div(apart)]
    const first = sin(u.add(sin(v.mul(turn * SAND.swayRate)).mul(SAND.sway)).mul(turn)).mul(0.5).add(0.5)
    const second = sin(u.mul(SAND.cross.x).add(v.mul(SAND.cross.y)).mul(turn).add(SAND.cross.phase)).mul(0.5).add(0.5)
    return first.mul(1 - SAND.cross.share).add(second.mul(SAND.cross.share))
  }
  const fadeAt = (at: Node<'vec2'>): Node<'float'> => float(1).sub(smoothstep(SAND.edge, 1, length(at).div(half)))
  /** `sandHeight`, on the GPU. */
  const heightAt = (at: Node<'vec2'>): Node<'float'> => crestAt(at).mul(fadeAt(at)).mul(high)

  /** Where on the sand a pixel is, in metres from its middle, and how far over it its sheet is lifted. */
  const vPlace = varyingProperty('vec3', 'vSandPlace')
  const placed = (lift: Node<'float'>) => Fn(() => {
    const p = positionGeometry
    vPlace.assign(vec3(p.x, p.y, lift))
    return vec3(p.x, p.y, heightAt(p.xy).add(lift))
  })()

  /** 1 where the pixel holds a grain, which it does `share` of the time; 0 elsewhere. `sheet` tells the sheets apart. */
  const grain = (share: Node<'float'>, sheet: Node<'uint'>): Node<'float'> => {
    // A grain's cell is the size a pixel sees there, in whole doublings, so that it stays put on the sand.
    const seen = min(length(dFdx(positionWorld)), length(dFdy(positionWorld))).mul(sand.grain.size)
    const cell = exp2(ceil(log2(max(seen, 1e-4))))
    const [x, y] = [floor(vPlace.x.add(sand.range).div(cell)).toUint(), floor(vPlace.y.add(sand.range).div(cell)).toUint()]
    const seed = x.mul(uint(1664525)).add(y).mul(uint(22695477)).add(sheet.mul(uint(1013904223))).add(floor(log2(cell).add(64)).toUint().mul(uint(69069)))
    return step(hash(seed), share)
  }

  type Unlit = Material & { colorNode: unknown; positionNode: unknown }
  const flat = (colour: Node, position: Node) => {
    const material = new THREE.MeshBasicNodeMaterial() as Unlit
    material.colorNode = colour
    material.positionNode = position
    return material
  }

  const fade = fadeAt(vPlace.xy)
  /** Grains leave the crests, not the troughs: how much of the haze a place gives off. */
  const blown = pow(crestAt(vPlace.xy), SAND.crest)
  /** How steeply the view meets the sand at a pixel: 0 grazing it, 1 straight onto it. */
  const meets = Fn(() => {
    const e = 0.5
    const slope = vec2(
      heightAt(vPlace.xy.add(vec2(e, 0))).sub(heightAt(vPlace.xy.sub(vec2(e, 0)))),
      heightAt(vPlace.xy.add(vec2(0, e))).sub(heightAt(vPlace.xy.sub(vec2(0, e)))),
    ).div(2 * e)
    const out = normalize(vec3(slope.x.negate(), slope.y.negate(), 1))
    return abs(dot(out, normalize(cameraPosition.sub(positionWorld))))
  })()
  const light = color(new THREE.Color(colourOf(sand.light.swatch))).mul(SAND.gain)

  // The sand itself: dark, with grains of its own colour, most on the crests and fewer toward the edge; and the light
  // that spills over a crest onto the slope under it, strongest where the view grazes the slope.
  const own = grain(fade.mul(blown.mul(1 - SAND.body.trough).add(SAND.body.trough)).mul(SAND.body.share), uint(0))
  const spilt = grain(clamp(pow(float(1).sub(meets), SAND.spill.fall).mul(blown).mul(fade).mul(SAND.spill.share * sand.light.strength), 0, 1), uint(SAND.shells + 1))
  const body = flat(color(new THREE.Color(colourOf(sand.body))).mul(SAND.body.gain).mul(own).add(light.mul(spilt)), placed(float(0)))

  // The haze: shell k of n is lifted top × ((k + ½) / n)², so the shells are closest together just over the sand.
  const along = instanceIndex.toFloat().add(0.5).div(SAND.shells)
  const lifted = placed(along.mul(along).mul(top))
  const share = Fn(() => {
    const lift = vPlace.z
    const k = sqrt(lift.div(top))
    // How thick a layer of haze this shell stands for, and how much haze there is at its height.
    const thick = k.mul((2 * top) / SAND.shells)
    const there = exp(lift.div(-fall)).div(fall)
    // The camera does not stand in the haze: what is nearer than `SAND.near` metres thins to nothing.
    const near = smoothstep(SAND.near * 0.25, SAND.near, length(cameraPosition.sub(positionWorld)))
    // A grazing view passes through more of the layer.
    return clamp(there.mul(thick).mul(SAND.density * sand.light.strength).mul(fade).mul(blown).mul(near).div(max(meets, 1 / SAND.grazing)), 0, 1)
  })()
  const sheet = sqrt(vPlace.z.div(top)).mul(SAND.shells).toUint().add(uint(1))
  const haze = flat(light.mul(grain(share, sheet)), lifted)
  haze.transparent = true
  haze.blending = THREE.AdditiveBlending
  haze.depthWrite = false
  haze.side = THREE.DoubleSide

  const geometry = new THREE.PlaneGeometry(sand.range, sand.range, SAND.cells, SAND.cells)
  const object = new THREE.Group()
  object.name = sand.id
  const ground = new THREE.Mesh(geometry, body)
  ground.name = `${sand.id} sand`
  const shells = new THREE.InstancedMesh(geometry, haze, SAND.shells)
  shells.name = `${sand.id} haze`
  // The sheet is bent on the GPU, so its bounds here are not where it is drawn.
  ground.frustumCulled = false
  shells.frustumCulled = false
  object.add(ground, shells)

  return {
    object,
    triangles: 2 * SAND.cells * SAND.cells * (SAND.shells + 1),
    sheets: SAND.shells + 1,
    dispose() {
      object.removeFromParent()
      shells.dispose()
      geometry.dispose()
      body.dispose()
      haze.dispose()
    },
  }
}
