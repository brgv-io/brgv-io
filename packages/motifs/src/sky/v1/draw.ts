/* Sky v1's drawing: a dome round the camera in the sky's colour, deep overhead and paler toward the horizon, with the
   sun where it stands; the scene's light, a sun and the sky's own soft light, so whatever stands on the land and
   takes the scene's light is lit by it; and the scene's haze, which the far land goes into. They are the scene's own
   light and fog, so an element under the sky needs to know nothing of it.

   It draws with three.js through loom: the stage hands it its own copy, so nothing here imports three.js. Nothing
   moves by itself, so the same part always draws the same picture. */
import { LIGHT } from '@brgv/loom'
import type { Drawing, DrawnPart } from '@brgv/world'
import type { SkyPart } from './sky.ts'

/** The numbers the look is made of. Provisional: each was set by eye. */
export const SKY_DRAWN = {
  /** How far the sky's hue is turned toward a clear day's blue, as a share of the colour wheel, and how much of its
   * colour's strength it keeps overhead and where the horizon is palest. The grass's sky, as it was. */
  turn: -0.06,
  strength: { over: 0.95, pale: 0.5 },
  /** How light the sky is overhead and where the horizon is palest, by night and on a clear day. */
  light: { over: [0.015, 0.6], pale: [0.06, 0.9] },
  /** How much of a clear day's light is left at night. */
  night: 0.03,
  /** How far up the sky the horizon's colour reaches, as a share of the way to overhead. */
  reach: 0.7,
  /** The sun in the sky: how wide its disc and its glow are, as the cosine of the angle from its middle, and how
   * bright the glow is. The glow fades out toward the horizon (`fades`, as the height of the way the eye looks), so
   * the sky meets the hazed land in the haze's own colour, with no line between them. */
  sun: { disc: 0.9995, glow: 24, bright: 0.35, fades: 0.12 },
  /** How far the dome is from the camera, in metres. It is drawn behind everything, whatever is further. */
  far: 1500,
  /** The light from the ground under the sky's soft light, as a share of the sky's own. */
  ground: 0.35,
} as const

const between = ([from, to]: readonly [number, number], share: number) => from + (to - from) * share

export const drawing: Drawing<SkyPart> = {
  draw(scene, part, on): DrawnPart<SkyPart> {
    const THREE = scene.three
    const { clamp, dot, max, mix, normalize, positionGeometry, cameraPosition, pow, smoothstep, uniform } = THREE.TSL
    const [overhead, horizon] = [uniform(new THREE.Color()), uniform(new THREE.Color())]
    /** How bright the sun's disc is: a clear day's is 1. */
    const sunLit = uniform(0)
    const sunWay = uniform(new THREE.Vector3(0, 0, 1))

    // The dome: its colour is the way the eye looks, from the horizon's up to overhead, and the sun where it stands.
    const above = new THREE.MeshBasicNodeMaterial()
    above.positionNode = positionGeometry.mul(SKY_DRAWN.far).add(cameraPosition)
    const way = normalize(positionGeometry)
    const near = max(dot(way, sunWay), 0)
    const sun = smoothstep(SKY_DRAWN.sun.disc, 1, near).add(pow(near, SKY_DRAWN.sun.glow).mul(SKY_DRAWN.sun.bright).mul(smoothstep(0, SKY_DRAWN.sun.fades, way.z)))
    above.colorNode = mix(horizon, overhead, smoothstep(0, SKY_DRAWN.reach, clamp(way.z, 0, 1))).add(sun.mul(sunLit))
    above.side = THREE.BackSide
    above.depthWrite = false
    above.depthTest = false
    above.fog = false
    const ball = new THREE.SphereGeometry(1, 48, 24)
    const dome = new THREE.Mesh(ball, above)
    dome.name = 'sky'
    dome.frustumCulled = false
    dome.renderOrder = -1

    const sunLight = new THREE.DirectionalLight(new THREE.Color(1, 1, 1), 0)
    const skyLight = new THREE.HemisphereLight(new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1), 0)
    skyLight.position.set(0, 0, 1)
    const object = new THREE.Group()
    object.name = 'sky v1'
    object.add(dome, sunLight, sunLight.target, skyLight)

    // The haze is the scene's fog. What was there before is put back when the sky goes.
    const before = scene.scene.fog
    const fog = new THREE.FogExp2(new THREE.Color(), 0)

    const set = (to: SkyPart, seen: 'above' | 'across') => {
      const day = Math.min(1, Math.max(0, to.day))
      const pale = Math.min(1, Math.max(0, to.pale))
      const own = { h: 0, s: 0, l: 0 }
      new THREE.Color(on.colourOf(to.swatch)).getHSL(own, THREE.SRGBColorSpace)
      const hue = own.h + SKY_DRAWN.turn
      const over = between(SKY_DRAWN.light.over, day)
      overhead.value.setHSL(hue, own.s * SKY_DRAWN.strength.over, over, THREE.SRGBColorSpace)
      horizon.value.setHSL(hue, own.s * between([SKY_DRAWN.strength.over, SKY_DRAWN.strength.pale], pale), between([over, between(SKY_DRAWN.light.pale, day)], pale), THREE.SRGBColorSpace)
      const lit = between([SKY_DRAWN.night, 1], day)
      sunLit.value = lit
      sunWay.value.set(to.sun.x, to.sun.y, to.sun.z)
      // The sun's light falls from where it stands, so a low sun leaves level ground dim and lights what faces it.
      sunLight.position.set(to.sun.x, to.sun.y, to.sun.z).multiplyScalar(1000)
      sunLight.intensity = LIGHT.neutral * (1 - LIGHT.skyFraction) * lit
      // The sky's own soft light is its colour, made light; from below comes a share of it, off the ground.
      skyLight.color.setHSL(hue, own.s * 0.5, 0.8, THREE.SRGBColorSpace)
      skyLight.groundColor.copy(skyLight.color).multiplyScalar(SKY_DRAWN.ground)
      skyLight.intensity = LIGHT.neutral * LIGHT.skyFraction * lit
      // Half of what is `haze` metres away has gone into the horizon's colour. From straight above the haze is left
      // out, so the land can be read as a map.
      const hazed = to.haze !== null && seen === 'across'
      fog.color.copy(horizon.value)
      fog.density = hazed ? Math.sqrt(Math.LN2) / Math.max(to.haze!, 1) : 0
      scene.scene.fog = hazed ? fog : before
    }
    set(part, on.seen)

    return {
      object,
      triangles: 2 * 48 * 24 - 2 * 48,
      reach: 0,
      high: 0,
      update(to, onto) {
        set(to, onto.seen)
        return true
      },
      dispose() {
        object.removeFromParent()
        if (scene.scene.fog === fog) scene.scene.fog = before
        sunLight.dispose()
        skyLight.dispose()
        ball.dispose()
        above.dispose()
      },
    }
  },
}
