/* The family an element is seen in on its page (W-039): which one, and the family's own values, as the fields thread's
   Controls takes. Every element's page has these controls, whatever the element. A family keeps the values set on it
   while another is looked at. */
import { useMemo, useState } from 'react'
import type { Field } from '@brgv/item'
import { FAMILIES, familyLook, familyOf, type FamilyLook } from '@brgv/loom'

/** The look an element starts in: the first family, as it starts. */
export const STARTS_IN: FamilyLook = { family: FAMILIES[0].id, values: Object.fromEntries(Object.entries(FAMILIES[0].controls).map(([name, range]) => [name, range.value])) }

/** The control that picks the family. The families are offered by their titles. */
const PICK = 'family'
const picked = (title: unknown) => FAMILIES.find(each => each.title === title) ?? FAMILIES[0]

/** The family controls as fields: which family, then what can be set on the one picked. */
export function familyFields(id: string): Field[] {
  const family = familyOf(id) ?? FAMILIES[0]
  return [
    { path: PICK, title: 'Family', says: 'How the element looks. Its shape stays the same.', type: 'select', options: FAMILIES.map(each => each.title), default: FAMILIES[0].title },
    ...Object.entries(family.controls).map(([name, range]): Field => ({ path: name, title: range.title, says: range.says, type: 'number', min: range.min, max: range.max, step: range.step, default: range.value })),
  ]
}

/** The family an element's page shows, the controls for it, and how a control changes it. */
export function useFamily() {
  const [family, pick] = useState<string>(STARTS_IN.family)
  const [kept, keep] = useState<Readonly<Record<string, Readonly<Record<string, number>>>>>({})
  const look = useMemo((): FamilyLook => {
    const held = familyLook({ family, values: kept[family] })
    return held.ok ? held.look : STARTS_IN
  }, [family, kept])
  const fields = useMemo(() => familyFields(family), [family])
  return {
    look,
    fields,
    says: familyOf(look.family)?.says ?? '',
    values: { ...look.values, [PICK]: familyOf(look.family)?.title } as Readonly<Record<string, unknown>>,
    change(path: string, value: number | string) {
      if (path === PICK) pick(picked(value).id)
      else keep(was => ({ ...was, [family]: { ...was[family], [path]: Number(value) } }))
    },
    /** Sets the whole look at once, as a saved version does: its family, and that family's values. */
    set(to: FamilyLook) {
      pick(to.family)
      keep(was => ({ ...was, [to.family]: { ...to.values } }))
    },
    /** Puts the look back to the one an element starts in: the first family, as it starts. */
    reset() {
      pick(STARTS_IN.family)
      keep({})
    },
  }
}
