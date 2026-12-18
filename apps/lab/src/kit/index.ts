/* The kit as the lab shows it (W-036, W-037): the elements a world of platforms is built from, which are motifs' own,
   and how each one's size is said, in units and in metres. This is the one place the lab takes them from. */
import { metres, type Element3D } from '@brgv/loom'
import { KIT, UNIT } from '@brgv/motifs'

export { KIT }

/** The kit's element with this id, if it has one. */
export const kitElement = (id: string): Element3D | undefined => KIT.find(each => each.id === id)

/** A length in units, as a number: "1", "0.2". */
const inUnits = (length: number) => metres(length / UNIT)

/** An element's size in one line: "1 × 1 × 0.2 units". */
export const sizeLine = (element: Element3D): string => `${inUnits(element.size.x)} × ${inUnits(element.size.y)} × ${inUnits(element.size.z)} units`

/** One measure of an element: its name, and its length in units and in metres. */
export interface Measure {
  readonly name: string
  readonly units: string
  readonly metres: string
}

/** An element's three measures: how wide, how long and how high it is. */
export function measuresOf(element: Element3D): Measure[] {
  const said = (name: string, length: number): Measure => ({ name, units: `${inUnits(length)} ${length === UNIT ? 'unit' : 'units'}`, metres: `${metres(length)} m` })
  return [said('Width', element.size.x), said('Length', element.size.y), said('Height', element.size.z)]
}
