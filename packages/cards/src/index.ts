import type { Item, Level, Sections } from '@brgv/item'
import { ruleItems } from './rules.ts'
import { exampleItems } from './runs/examples.ts'
import { ringItems } from './ring/ring.ts'
import { sphereItems } from './sphere/sphere.ts'
import { terrainItems } from './terrain/terrain.ts'
import { cameraItems } from './camera/camera.ts'
import { openingItems } from './camera/opening.ts'

export const name = '@brgv/cards'
export const says = 'The layouts an agent writes for the 3D world (paths, platforms and terrain), and the world’s rules they keep.'
export const icon = 'layers'
export const levels: readonly Level[] = ['kind', 'group']
export const sections: Sections = {
  card: {
    says: 'Example cards, each drawn as the world it lays out, its values as controls; a refused one says which rule it breaks.',
    groups: {
      Paths: 'Runs of straights and bends, open or closed.',
      Möbius: 'Closed paths whose surface makes half twists.',
      Platforms: 'Places rather than paths: spheres and rings of tiles.',
      Terrain: 'Land made in steps: an outline, a path over it, then tiles and dunes.',
      Cameras: 'How the camera rides between stations: from one shot to the next on a rail of its own.',
      Openings: 'How a world is first seen: from the logo in space, down to the land and its first station.',
    },
  },
  rule: {
    says: 'The world’s rules: how every card is built, and what a card may not do.',
    groups: {
      'Worked out': 'Rules the engine applies to every card: its lean, its easing, its camera.',
      Enforced: 'Limits a card is refused for breaking.',
    },
  },
}

export const items: readonly Item[] = [...exampleItems, ...sphereItems, ...ringItems, ...terrainItems, ...cameraItems, ...openingItems, ...ruleItems]

export { DRAWS, EFFECTS, VIEWS, type Draw, type Effect, type View } from './ride.ts'
export { RULES, TWIST_PLACE, TWIST_PLACES, ruleItems, type Measure, type Rule, type TwistPlace } from './rules.ts'
export { EXAMPLES, exampleItems } from './runs/examples.ts'
export { LARGEST_RING, RING, RINGS, RING_ACTIVE, RING_ACTIVE_STATES, RING_CAMERA, RING_PICKED, RING_SHOWN, activeOf, RING_TILES, SMALLEST_RING, STEEPEST_RING_BANK, WIDEST_RING_GAP, buildRing, ringItem, ringItems, ringRefusals, ringShot, ruleBankOf, runsOfRing, shownRing, trialsOf, type BuiltRing, type Ring, type RingActiveShown, type RingCamera, type RingTiles, type RingTrials, type ShownRing } from './ring/ring.ts'
export { RUNS, bankOf, build, grown, pathOf, refusals, turnOf, twistOf, windowsOf, type Built, type Runs } from './runs/runs.ts'
export { LONGEST_RUN, TEST_S, allowsRuns, followRuns, runsControls, runsItem, type Shown } from './runs/test-s.ts'
export { LARGEST_SPHERE, SPHERE, SPHERES, SPHERE_TILES, SPHERE_VIEWS, WIDEST_GAP, buildSphere, radiusOf, sphereItem, sphereItems, sphereRefusals, type BuiltSphere, type ShownSphere, type Sphere, type SphereTiles, type SphereView } from './sphere/sphere.ts'
export { LARGEST_TERRAIN, SMALLEST_TERRAIN, TERRAIN_BLOB, TERRAIN_HOME, TERRAINS, TERRAIN_STATIONS, TERRAIN_STEPPED, TERRAIN_STEPS, stationsOf, buildTerrain, terrainItem, terrainItems, type BuiltTerrain, type Terrain, type TerrainStation, type TerrainStep } from './terrain/terrain.ts'
export { CAMERAS, CAMERA_NAMES, SHOT, cameraItem, cameraItems, follower, railShot, shotAt, type Camera, type CameraName, type Shot, type Stations } from './camera/camera.ts'
export { OPENINGS, OPENING_BEATS, openingItem, openingItems, openingOn, type Framing, type Opening, type OpeningBeat, type OpeningName, type OpeningOn, type PlayedOpening } from './camera/opening.ts'
export * from './world.ts'
