import type { Scene3D } from './space.ts'

/** A sun plus soft sky light, both white. three.js shows a matte face at its true colour when the light reaching
 * it totals pi (a Lambertian surface returns colour × irradiance / pi). */
export const LIGHT = {
  neutral: Math.PI,
  /** Fraction of the light on an upward face that comes from the sky; the rest comes from the sun. */
  skyFraction: 0.19,
  sunDirection: { x: 6, y: -7, z: 18 },
  /** The small specular reflection three.js's standard material keeps even at roughness 1, as a fraction of full light. */
  specularFloor: 0.0093,
  /** For surfaces that turn over: the share of the light on an upward face that reaches one turned to the ground. */
  bounce: 0.7,
} as const

/** Adds the sun and sky to the scene at `strength` (1 = neutral). `below` is the share of the light on an upward face
 * that also reaches a face turned to the ground, bounced back from opposite the sun, from 0 (none: such a face is
 * black) to 1; a surface that turns over, such as a Möbius strip, needs some to be seen from underneath. Returns a
 * function that removes them. */
export function light(scene: Scene3D, strength = 1, below = 0): () => void {
  const THREE = scene.three
  const white = new THREE.Color(1, 1, 1)
  const sun = LIGHT.sunDirection
  const sunOnTop = sun.z / Math.hypot(sun.x, sun.y, sun.z)
  const sky = new THREE.HemisphereLight(white, white, LIGHT.neutral * LIGHT.skyFraction * strength)
  sky.groundColor.setScalar(below)
  sky.position.set(0, 0, 1)
  const directional = new THREE.DirectionalLight(white, ((LIGHT.neutral * (1 - LIGHT.skyFraction)) / sunOnTop) * strength)
  directional.position.set(sun.x, sun.y, sun.z)
  const lights = [sky, directional]
  if (below > 0) {
    // From opposite the sun, so every face turned away from it gets a share of its light.
    const bounce = new THREE.DirectionalLight(white, ((LIGHT.neutral * (1 - LIGHT.skyFraction)) / sunOnTop) * below * strength)
    bounce.position.set(-sun.x, -sun.y, -sun.z)
    lights.push(bounce)
  }
  scene.scene.add(...lights)
  return () => {
    for (const l of lights) {
      l.removeFromParent()
      l.dispose()
    }
  }
}
