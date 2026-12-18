/* The families (W-039): the looks an element can be drawn in. A family changes how an element looks, never its shape,
   and every element takes every family, so an element's own code says nothing of them. Here is what each family is and
   what can be set on it; `dress` draws them. */

/** One thing that can be set on a family: a number in a range, in the form an element's own ranges have. */
export interface FamilyRange {
  readonly title: string
  readonly says: string
  /** The value it starts at. */
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step: number
}

export interface Family {
  readonly id: string
  /** What it is shown by. */
  readonly title: string
  readonly says: string
  /** What can be set on it, by the name each value comes under. */
  readonly controls: Readonly<Record<string, FamilyRange>>
}

/** Every family, in the order they are offered. The first is the one an element starts in. */
export const FAMILIES = [
  {
    id: 'storybook',
    title: 'Grainy storybook',
    says: 'Painted tones that break into grain where they meet, with a ragged outline.',
    controls: {
      grain: { title: 'Grain', says: 'How far the painted tones break into speckles where they meet.', value: 0.6, min: 0, max: 1, step: 0.01 },
      edge: { title: 'Rough edge', says: 'How ragged the outline of a rounded shape is. A straight edge stays straight.', value: 0.5, min: 0, max: 1, step: 0.01 },
    },
  },
  { id: 'soft', title: 'Soft and glowing', says: 'Smooth, toy-like matter whose colours melt into each other and spill on what is under them.', controls: {} },
  { id: 'soaked', title: 'Soaked in colour', says: 'All of it in one burning colour of its own, its foot lost in mist.', controls: {} },
  { id: 'lines', title: 'Glowing lines', says: 'A flat dark body in its own blue, with light only where a hand would draw a line.', controls: {} },
  { id: 'points', title: 'Points of light', says: 'No surface and none of its colours, only dust resting on the shape.', controls: {} },
] as const satisfies readonly Family[]

export type FamilyId = (typeof FAMILIES)[number]['id']

/** A family and a value for each of its controls: how an element is dressed. */
export interface FamilyLook {
  readonly family: FamilyId
  readonly values: Readonly<Record<string, number>>
}

/** The family with this id, if there is one. */
export const familyOf = (id: string): Family | undefined => FAMILIES.find(each => each.id === id)

/** The whole look from what is given of it: the first family where none is named, and each control at the value it
 * starts at where none is given. Or why it cannot be taken, a sentence for each thing wrong. */
export function familyLook(given: { readonly family?: string; readonly values?: Readonly<Record<string, unknown>> } = {}): { readonly ok: true; readonly look: FamilyLook } | { readonly ok: false; readonly problems: string[] } {
  const family = given.family === undefined ? FAMILIES[0] : familyOf(given.family)
  if (!family) return { ok: false, problems: [`There is no family "${given.family}": the families are ${FAMILIES.map(each => each.id).join(', ')}.`] }
  const controls: Family['controls'] = family.controls
  const names = Object.keys(controls)
  const problems = Object.keys(given.values ?? {}).filter(name => !Object.hasOwn(controls, name))
    .map(name => `The family ${family.id} has no control "${name}": ${names.length ? `its controls are ${names.join(', ')}` : 'it has no controls'}.`)
  const values: Record<string, number> = {}
  for (const [name, range] of Object.entries(controls)) {
    const value = given.values && Object.hasOwn(given.values, name) ? given.values[name] : range.value
    if (typeof value !== 'number' || !(value >= range.min && value <= range.max)) problems.push(`The family ${family.id}'s control "${name}" takes a number from ${range.min} to ${range.max}, not ${JSON.stringify(value)}.`)
    else values[name] = value
  }
  return problems.length ? { ok: false, problems } : { ok: true, look: { family: family.id as FamilyId, values } }
}
