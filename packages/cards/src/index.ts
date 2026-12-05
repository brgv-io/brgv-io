import type { Item, Level } from '@brgv/thread'
import { ruleItems } from './rules.ts'
import { exampleItems } from './runs/examples.ts'
import { sphereItems } from './sphere/sphere.ts'

export const name = '@brgv/cards'
export const says = 'Layout card kinds: one schema per card kind, the world’s rules, and example cards.'
export const icon = 'layers'
export const levels: readonly Level[] = ['kind', 'group']

export const items: readonly Item[] = [...exampleItems, ...sphereItems, ...ruleItems]

export { DRAWS, EFFECTS, VIEWS, type Draw, type Effect, type View } from './ride.ts'
export { RULES, TWIST_PLACE, TWIST_PLACES, ruleItems, type Measure, type Rule, type TwistPlace } from './rules.ts'
export { EXAMPLES, exampleItems } from './runs/examples.ts'
export { RUNS, bankOf, build, grown, pathOf, refusals, turnOf, twistOf, windowsOf, type Built, type Runs } from './runs/runs.ts'
export { LONGEST_RUN, TEST_S, allowsRuns, followRuns, runsControls, runsItem, type Shown } from './runs/test-s.ts'
export { LARGEST_SPHERE, SPHERE, SPHERES, SPHERE_TILES, SPHERE_VIEWS, WIDEST_GAP, buildSphere, radiusOf, sphereItem, sphereItems, sphereRefusals, type BuiltSphere, type ShownSphere, type Sphere, type SphereTiles, type SphereView } from './sphere/sphere.ts'
export * from './world.ts'
