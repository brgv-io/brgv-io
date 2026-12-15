import { controlsFor, z, type Item } from '@brgv/item'
import { SAND_CRESTS, SAND_SURFACES } from '@brgv/loom'
import { TILE_SWATCHES } from '@brgv/thread'
import { isPruned, itemOf } from '@brgv/world'
import { LIBRARY } from './library.ts'
import { SAND_FIELD, SAND_LIGHTS } from './sand/sand.ts'
import { TILE } from './tile/tile.ts'


export const items: readonly Item[] = [
  {
    id: TILE.id,
    name: TILE.name,
    kind: 'element',
    says: TILE.says,
    data: TILE,
    controls: controlsFor(TILE, {
      'shape.cornerRadius': z.number().min(0).max(5).multipleOf(0.05).meta({ title: 'Corner radius (m)', description: 'How round the tile’s corners are. At 0 they are square.' }),
      'border.width': z.number().min(0.01).max(1).multipleOf(0.01).meta({ title: 'Border width (m)', description: 'How wide the line round the tile’s edge is.' }),
      'border.glow': z.number().min(0).max(1).multipleOf(0.05).meta({ title: 'Border glow', description: 'How much the border glows, in the swatch’s own hue made light. 0 is none.' }),
      'size.z': z.number().min(0.05).max(2).multipleOf(0.05).meta({ title: 'Thickness (m)', description: 'How thick the tile is, from its top face to its underside.' }),
      swatch: z.enum(TILE_SWATCHES).meta({ title: 'Swatch', description: 'The tile’s one colour. The border, its contrast and both finishes follow from it by rule.' }),
    }),
  },
  {
    id: SAND_FIELD.id,
    name: SAND_FIELD.name,
    kind: 'element',
    says: SAND_FIELD.says,
    data: SAND_FIELD,
    controls: controlsFor(SAND_FIELD, {
      range: z.number().min(100).max(1000).multipleOf(10).meta({ title: 'Range (m)', description: 'How far across the sand reaches. Its dunes flatten toward the edge, so it ends in the dark.' }),
      'dunes.height': z.number().min(0).max(40).multipleOf(1).meta({ title: 'Dune height (m)', description: 'How high a crest stands over the troughs. At 0 the sand is flat.' }),
      'dunes.length': z.number().min(30).max(300).multipleOf(5).meta({ title: 'Dune length (m)', description: 'How far one crest is from the next.' }),
      'crests.shape': z.enum(SAND_CRESTS).meta({ title: 'Crests', description: 'Whether the crests run in rows, side by side, or in rings round the middle.' }),
      'crests.radius': z.number().min(10).max(150).multipleOf(1).meta({ title: 'First ring (m)', description: 'Rings only: how far from the middle the first crest is. That crest is a true circle at full height, so a round platform can lie on it.' }),
      'crests.wander': z.number().min(0).max(40).multipleOf(1).meta({ title: 'Wander (m)', description: 'Rings only: how far the other crests stray from true circles. The first crest never strays, and none strays more than a quarter of the dune length.' }),
      surface: z.enum(SAND_SURFACES).meta({ title: 'Surface', description: 'How the sand is drawn: as grains, points of light on black; as a texture, a rippled surface with only the glow over its crests as a haze of points; or smooth, the same texture with the glow drawn on the sand itself. Each is much less work to draw than the one before.' }),
      'haze.height': z.number().min(0.5).max(12).multipleOf(0.5).meta({ title: 'Haze height (m)', description: 'How high the grains blown off the sand reach before they thin out.' }),
      'grain.size': z.number().min(1).max(4).multipleOf(0.5).meta({ title: 'Grain (px)', description: 'How big one grain is drawn, however far away it is.' }),
      'light.strength': z.number().min(0).max(3).multipleOf(0.1).meta({ title: 'Light', description: 'How strong the light is. Where grains crowd, its colour burns out toward white.' }),
      'light.swatch': z.enum(SAND_LIGHTS).meta({ title: 'Light colour', description: 'The light’s colour, one of the brand’s own.' }),
    }),
  },
  // The world's elements (W-015): each version is an item, its settings its controls and its stages its stepper. A
  // pruned version has only its numbers left, so it has no page.
  ...LIBRARY.flatMap(version => (isPruned(version) ? [] : [itemOf(version)])),
]
