/* item list and item show, as plain functions of a package in the item contract. The command runs them on the
   checkout; swatch runs the same ones on the package it has loaded, so what it shows is their real answer. */
import { fieldsOf, type Docs, type Field, type Item, type Package } from '@brgv/item'
import type { Choice } from './declaration.ts'

/** A package's short name: `@brgv/thread` is `thread`. */
export const shortName = (pkg: Pick<Package, 'name'>) => pkg.name.split('/').pop() as string

/** A control in the form `brgv item choices` takes it. A list whose default is not its first value says so. */
export type Shown = Choice | (Choice & { readonly default: string })

export function choiceOf(field: Field): Shown {
  const said = { title: field.title, says: field.says ?? '' }
  if (field.type === 'number') return { ...said, value: field.default, min: field.min, max: field.max, step: field.step }
  return field.default === field.options[0] ? { ...said, options: [...field.options] } : { ...said, options: [...field.options], default: field.default }
}

export const choicesOf = (item: Item): Record<string, Shown> => Object.fromEntries(fieldsOf(item.controls).map(field => [field.path, choiceOf(field)]))

export interface Listed {
  readonly id: string
  readonly name: string
  readonly kind: string
  readonly group?: string
  /** The paths of the values a viewer can change: for a component, its choices. */
  readonly choices: readonly string[]
}

/** One section of a package as item list gives it: its kind, what it holds, how many items, and its groups alike. */
export interface ListedSection {
  readonly kind: string
  readonly says: string
  readonly count: number
  readonly groups: readonly { readonly name: string; readonly says: string; readonly count: number }[]
}

/** A package's sections in the order its items come, each with what the package says it holds. */
export function sectionsOf(pkg: Package): ListedSection[] {
  const kinds = [...new Set(pkg.items.map(item => item.kind))]
  return kinds.map(kind => {
    const held = pkg.items.filter(item => item.kind === kind)
    const groups = [...new Set(held.flatMap(item => (item.group === undefined ? [] : [item.group])))]
    const section = pkg.sections[kind]
    return {
      kind,
      says: section?.says ?? '',
      count: held.length,
      groups: groups.map(name => ({ name, says: section?.groups?.[name] ?? '', count: held.filter(item => item.group === name).length })),
    }
  })
}

export function itemList(pkg: Package) {
  const items: Listed[] = pkg.items.map(item => ({
    id: item.id,
    name: item.name,
    kind: item.kind,
    ...(item.group ? { group: item.group } : {}),
    choices: fieldsOf(item.controls).map(field => field.path),
  }))
  return { ok: true as const, package: pkg.name, says: pkg.says, sections: sectionsOf(pkg), items }
}

/** A component's demo: where it is, and its code. */
export interface Demo {
  readonly file: string
  readonly code: string
}

export function itemShow(pkg: Package, docs: Readonly<Record<string, Docs>>, id: string, demo?: Demo) {
  const item = pkg.items.find(i => i.id === id)
  if (!item) return { ok: false as const, problems: [`${pkg.name} has no item "${id}": brgv item list ${shortName(pkg)} lists them.`] }
  return {
    ok: true as const,
    id: item.id,
    name: item.name,
    kind: item.kind,
    ...(item.group ? { group: item.group } : {}),
    says: item.says,
    choices: choicesOf(item),
    ...(docs[id] ? { docs: docs[id] } : {}),
    ...(demo ? { demo } : {}),
  }
}
