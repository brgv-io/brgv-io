/* What an element's drawing is: the shape every element version's own drawing code keeps, so `@brgv/world/draw` can
   draw a record from whatever elements it holds. Types only, so the contract can name a drawing without loading one.
   A drawing draws with three.js through loom: it is handed the stage's own copy of three.js, as loom's makers are. */
import type { ColourOf, Drawn, Scene3D } from '@brgv/loom'
import type { Land } from './land.ts'

/** What a part is drawn on, and how it is being looked at. */
export interface DrawnOn {
  /** The land as the elements before this one left it, and as this one leaves it. They are the same land when this
   * element does not shape it. */
  readonly before: Land
  readonly land: Land
  readonly colourOf: ColourOf
  /** From where it is seen: from straight `above`, as a map is, or `across` the land. Haze is left out from above, so
   * the land can be read. */
  readonly seen: 'above' | 'across'
  /** The slot picked in the stage shown, when the stage has a pick and a viewer has picked one: the drawing may mark
   * it. It is the viewer's, never the record's. */
  readonly picked?: string
}

/** An element's part, drawn. */
export interface DrawnPart<Part = unknown> extends Drawn {
  /** How many triangles it is made of. */
  readonly triangles: number
  /** How far from the middle it reaches, and how high over z 0, in metres: where a camera must stand to see all of
   * it. Both 0 for a part with no place, such as light. */
  readonly reach: number
  readonly high: number
  /** From where it is first seen when it is shown by itself. Without it, across the land. */
  readonly seen?: 'above' | 'across'
  /** Takes another part, or the same part on other ground, without making anything again: a slider only changes
   * numbers. False when it cannot: then it is drawn again. */
  update?(part: Part, on: DrawnOn): boolean
}

/** An element version's drawing: how its part is drawn. The same part on the same ground always draws the same
 * picture: nothing in it moves by itself, and nothing is left to chance. What it adds to the scene, and whatever it
 * sets on the scene itself (its lights, its fog, its background), it takes away again when it is disposed of. */
export interface Drawing<Part = unknown> {
  draw(scene: Scene3D, part: Part, on: DrawnOn): DrawnPart<Part>
}
