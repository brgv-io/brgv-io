import type { Item, Level } from '@brgv/item'
import { ruleItems } from './rules.ts'
import { exampleItems } from './runs/examples.ts'
import { ringItems } from './ring/ring.ts'
import { sphereItems } from './sphere/sphere.ts'
import { terrainItems } from './terrain/terrain.ts'

export const name = '@brgv/cards'
export const says = 'Layout card kinds: one schema per card kind, the world’s rules, and example cards.'
export const icon = 'layers'
export const levels: readonly Level[] = ['kind', 'group']

export const items: readonly Item[] = [...exampleItems, ...sphereItems, ...ringItems, ...terrainItems, ...ruleItems]

export { DRAWS, EFFECTS, VIEWS, type Draw, type Effect, type View } from './ride.ts'
export { RULES, TWIST_PLACE, TWIST_PLACES, ruleItems, type Measure, type Rule, type TwistPlace } from './rules.ts'
export { EXAMPLES, exampleItems } from './runs/examples.ts'
export { LARGEST_RING, RING, RINGS, RING_ACTIVE, RING_ACTIVE_STATES, RING_CAMERA, RING_PICKED, RING_SHOWN, activeOf, RING_TILES, SMALLEST_RING, STEEPEST_RING_BANK, WIDEST_RING_GAP, buildRing, ringItem, ringItems, ringRefusals, ringShot, ruleBankOf, runsOfRing, shownRing, trialsOf, type BuiltRing, type Ring, type RingActiveShown, type RingCamera, type RingTiles, type RingTrials, type ShownRing } from './ring/ring.ts'
export { RUNS, bankOf, build, grown, pathOf, refusals, turnOf, twistOf, windowsOf, type Built, type Runs } from './runs/runs.ts'
export { LONGEST_RUN, TEST_S, allowsRuns, followRuns, runsControls, runsItem, type Shown } from './runs/test-s.ts'
export { LARGEST_SPHERE, SPHERE, SPHERES, SPHERE_TILES, SPHERE_VIEWS, WIDEST_GAP, buildSphere, radiusOf, sphereItem, sphereItems, sphereRefusals, type BuiltSphere, type ShownSphere, type Sphere, type SphereTiles, type SphereView } from './sphere/sphere.ts'
export { LARGEST_TERRAIN, SMALLEST_TERRAIN, TERRAIN_BLOB, TERRAIN_STEPPED, TERRAIN_STEPS, buildTerrain, terrainItem, terrainItems, type BuiltTerrain, type Terrain, type TerrainStep } from './terrain/terrain.ts'
export * from './world.ts'
