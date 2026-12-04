import { z } from 'zod'

/** One thing that can be changed: a number in a range with a step, or one of a list. */
export type Control = z.ZodNumber | z.ZodEnum

/** What can be changed in an item: one control per path into its data, such as `shape.cornerRadius`. Each
 * control's default is the value at its path. */
export type Controls = z.ZodObject<Record<string, z.ZodDefault<Control>>>

/** The one shape every design system package gives its items in. */
export interface Item<Data = unknown> {
  /** Unique within its package; lower case words and dashes, optionally in parts split by `/`. */
  readonly id: string
  readonly name: string
  /** Tells a viewer which renderer draws it. */
  readonly kind: string
  /** A heading the item is listed under within its kind. */
  readonly group?: string
  /** One line on what it is. */
  readonly says: string
  readonly data: Data
  readonly controls: Controls
}

/** One value a part takes: its type, the values allowed, and its default. */
export interface Prop {
  readonly name: string
  readonly type: string
  /** The allowed values, when the type is a list of them. */
  readonly values?: readonly string[]
  readonly default?: string
  readonly required: boolean
  readonly says?: string
}

/** One exported piece of an item's code, such as `DropdownMenuItem`. */
export interface Part {
  readonly name: string
  /** What it draws: an element such as `<button>`, or a primitive such as `DropdownMenu.Item (radix-ui)`. */
  readonly renders?: string
  /** The element or primitive whose props it also passes on, beyond its own. */
  readonly passes?: string
  /** Its `data-slot`, for styling it from outside. */
  readonly slot?: string
  /** The other `data-` attributes it sets. */
  readonly attributes: readonly string[]
  readonly props: readonly Prop[]
}

/** One labelled example and its code. */
export interface Example {
  readonly label: string
  readonly code: string
}

/** One part drawn live with props a viewer sets: which props, and its code, where `{...props}` stands for them. */
export interface Playground {
  readonly part: string
  readonly props: readonly string[]
  readonly code: string
}

/** How to use an item in code: the reference a viewer shows beside it and an agent reads. */
export interface Docs {
  readonly import: string
  readonly playground?: Playground
  readonly parts: readonly Part[]
  readonly examples: readonly Example[]
  /** The design tokens it reads, as CSS variables. */
  readonly tokens: readonly string[]
  /** Where its code is, from the repository's root. */
  readonly source: string
}

/** An item field a package can be organised by. */
export type Level = 'kind' | 'group'

export interface Package {
  readonly name: string
  readonly says: string
  /** The name of a lucide icon, in lower case words and dashes. */
  readonly icon: string
  /** The item fields the package is organised by, outermost first. An item with no value for one sits a level up. */
  readonly levels: readonly Level[]
  readonly items: readonly Item[]
  /** The docs of its items, by item id, loaded when first asked for. */
  readonly docs?: () => Promise<Readonly<Record<string, Docs>>>
}

export const NO_CONTROLS: Controls = z.object({})

/** Controls for `data`, each defaulting to the value at its path. */
export function controlsFor(data: object, controls: Record<string, Control>): Controls {
  return z.object(Object.fromEntries(Object.entries(controls).map(([path, control]) => [path, control.default(valueAt(data, path) as never)])))
}

export function valueAt(data: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], data)
}

/** A copy of `data` with each value put at its path. */
export function withValues<Data>(data: Data, values: Record<string, unknown>): Data {
  const copy = structuredClone(data)
  for (const [path, value] of Object.entries(values)) {
    const keys = path.split('.')
    const last = keys.pop() as string
    const parent = keys.reduce((at, key) => at[key] as Record<string, unknown>, copy as Record<string, unknown>)
    parent[last] = value
  }
  return copy
}

/** A control as plain values a form can draw. */
export type Field =
  | { readonly path: string; readonly title: string; readonly type: 'number'; readonly min: number; readonly max: number; readonly step: number; readonly default: number }
  | { readonly path: string; readonly title: string; readonly type: 'select'; readonly options: readonly string[]; readonly default: string }

/** The controls as fields, read from their JSON Schema. Throws on a number without a range and step. */
export function fieldsOf(controls: Controls): Field[] {
  const { properties = {} } = z.toJSONSchema(controls)
  return Object.entries(properties).map(([path, p]) => {
    if (typeof p === 'boolean') throw new Error(`The control "${path}" has no schema.`)
    const title = p.title ?? path
    if (p.enum) return { path, title, type: 'select', options: p.enum.map(String), default: String(p.default) }
    if (p.type !== 'number' || p.minimum === undefined || p.maximum === undefined || p.multipleOf === undefined) {
      throw new Error(`The control "${path}" needs a range and a step.`)
    }
    return { path, title, type: 'number', min: p.minimum, max: p.maximum, step: p.multipleOf, default: Number(p.default) }
  })
}

const ID = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*$/
const ICON = /^[a-z0-9]+(-[a-z0-9]+)*$/
const LEVELS: readonly string[] = ['kind', 'group'] satisfies Level[]

/** What breaks the item contract in a package, in sentences. Empty when nothing does. */
export function problems(pkg: Package): string[] {
  const found: string[] = []
  const text = (value: unknown) => typeof value === 'string' && value.trim() !== ''
  if (!text(pkg.name) || !text(pkg.says)) found.push('The package needs a name and a one-line says.')
  if (!text(pkg.icon) || !ICON.test(pkg.icon)) found.push('The package needs an icon: a name in lower case words and dashes.')
  if (!Array.isArray(pkg.levels)) found.push('The package needs its levels: the item fields it is organised by.')
  else for (const level of pkg.levels) if (!LEVELS.includes(level)) found.push(`The level "${level}" is not kind or group.`)
  const seen = new Set<string>()
  for (const item of pkg.items) {
    const label = `Item "${item.id}"`
    if (!ID.test(item.id)) found.push(`${label}: the id must be lower case words and dashes, in parts split by /.`)
    if (seen.has(item.id)) found.push(`${label}: the id is used twice.`)
    seen.add(item.id)
    for (const key of ['name', 'kind', 'says'] as const) if (!text(item[key])) found.push(`${label}: ${key} is missing.`)
    if (item.data === undefined) found.push(`${label}: data is missing.`)
    if (!(item.controls instanceof z.ZodObject)) {
      found.push(`${label}: controls must be a Zod object.`)
      continue
    }
    for (const [path, control] of Object.entries(item.controls.shape)) {
      const fallback = control.parse(undefined)
      if (!control.unwrap().safeParse(fallback).success) found.push(`${label}: the default of "${path}" does not fit its control.`)
      if (fallback !== valueAt(item.data, path)) found.push(`${label}: the default of "${path}" is not the value in its data.`)
    }
    try {
      fieldsOf(item.controls)
    } catch (error) {
      found.push(`${label}: ${(error as Error).message}`)
    }
  }
  return found
}
