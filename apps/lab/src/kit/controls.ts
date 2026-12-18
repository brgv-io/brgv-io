/* An element in progress's controls, as its page draws them (W-036): the controls its code gives, as the fields
   thread's Controls takes, and the values the page holds for them. The page keeps one set of values, which the
   controls show and the frame draws from, so the two cannot disagree. */
import type { ElementControls } from '@brgv/api/elements'
import type { Field } from '@brgv/item'

/** A value for each control, by the control's name: what the element's code draws from. */
export type Values = Readonly<Record<string, number | string>>

/** The controls as fields, in the order the element gives them: a range is a number, a pick one of a list that
 * starts at its first option. */
export function fieldsOf(controls: ElementControls): Field[] {
  return Object.entries(controls).map(([path, control]): Field =>
    'options' in control
      ? { path, title: control.title, says: control.says, type: 'select', options: control.options, default: control.options[0]! }
      : { path, title: control.title, says: control.says, type: 'number', min: control.min, max: control.max, step: control.step, default: control.value },
  )
}

const fits = (field: Field, value: unknown): value is number | string =>
  field.type === 'number' ? typeof value === 'number' && value >= field.min && value <= field.max : typeof value === 'string' && field.options.includes(value)

/** A value for every field: the one kept, where it still fits its control, and the control's default where it does
 * not or none is kept. So when an agent changes the controls, what was set stays where it can. */
export function valuesFor(fields: readonly Field[], kept: Readonly<Record<string, unknown>>): Values {
  return Object.fromEntries(fields.map(field => [field.path, fits(field, kept[field.path]) ? (kept[field.path] as number | string) : field.default]))
}
