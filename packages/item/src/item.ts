import { z } from 'zod'

/** One thing that can be changed: a number in a range with a step, or one of a list. */
export type Control = z.ZodNumber | z.ZodEnum

/** What can be changed in an item: one control per path into its data, such as `shape.cornerRadius`. Each
 * control's default is the value at its path. */
export type Controls = z.ZodObject<Record<string, z.ZodDefault<Control>>>

/** Every kind of item, with what one item of it is. A kind names what an item is, not how it is drawn, and means the
 * same in every package that uses it; a viewer has one renderer for each. A new kind is a new line here. */
export const KINDS = {
  colour: 'A colour token: a role, its value, and where the value comes from.',
  type: 'A type style: its typeface, weight, size and line height.',
  motion: 'A set of motion tokens: how long things take, how they ease, or how far they travel.',
  component: 'A React part pages are built from, with its demo and its docs.',
  rule: 'Something that must always hold, with its numbers or the test that guards it.',
  look: 'The logo drawn live from a set of settings.',
  file: 'A file that ships as it is, such as a logo or icon SVG.',
  lab: 'A workshop where every setting of something is changed, saved and exported.',
  loading: 'A loading screen.',
  cast: 'The agents together.',
  agent: 'One agent: its look, its temperament and its voice.',
  element: 'A piece of the 3D world, as data the engine draws.',
  card: 'A layout of the 3D world an agent writes: a path, a platform or a terrain.',
  declaration: 'What a command declares it can do.',
  command: 'One command and its arguments.',
} as const

export type Kind = keyof typeof KINDS

/** The one shape every design system package gives its items in. */
export interface Item<Data = unknown> {
  /** Unique within its package; lower case words and dashes, optionally in parts split by `/`. */
  readonly id: string
  readonly name: string
  /** What it is, from `KINDS`. It is also the section it is listed in, and tells a viewer which renderer draws it. */
  readonly kind: Kind
  /** A heading the item is listed under within its kind. */
  readonly group?: string
  /** One line on what it is. */
  readonly says: string
  readonly data: Data
  readonly controls: Controls
  /** The values the item works out from its others, kept in step: given every control's value after one changes, the
   * values with each that depends on the rest brought up to date, so a control always shows what is drawn. */
  readonly follow?: (values: Readonly<Record<string, unknown>>) => Record<string, unknown>
  /** Whether the item can be drawn with these values, by its own rules. Without it, every value its controls take is. */
  readonly allows?: (values: Readonly<Record<string, unknown>>) => boolean
  /** The steps the item is made in, when it is made in steps. */
  readonly steps?: Steps
}

/** An item made in steps, one after another: a viewer shows the steps in order, and under them only the controls of
 * the step it is on. */
export interface Steps {
  /** The path of the control that says which step is shown: a list with one value a step, in the steps' order. A
   * viewer draws it as the steps themselves, not among the controls. */
  readonly control: string
  readonly steps: readonly Step[]
}

export interface Step {
  /** The step control's value for this step. */
  readonly value: string
  readonly title: string
  /** One line on what the step makes. */
  readonly says: string
  /** The paths of the controls that are this step's, in order. Every other control belongs to exactly one step. */
  readonly controls: readonly string[]
  /** When the step sets the same few things for each of several parts, one part at a time: the control that picks
   * the part, a list, and for each of its values the controls of that part. A viewer shows the picker, then only the
   * picked part's controls. */
  readonly pick?: { readonly control: string; readonly controls: Readonly<Record<string, readonly string[]>> }
}

/** The paths of the controls a step shows with the values as they are: its own, then its picker and the picked part's. */
export function stepControls(step: Step, values: Readonly<Record<string, unknown>>): string[] {
  return [...step.controls, ...(step.pick ? [step.pick.control, ...(step.pick.controls[String(values[step.pick.control])] ?? [])] : [])]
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

/** What one section of a package holds there, in one sentence, and each of its groups in one sentence. */
export interface Section {
  readonly says: string
  readonly groups?: Readonly<Record<string, string>>
}

/** A package's sections: one for each kind its items are, by kind. */
export type Sections = Readonly<Partial<Record<Kind, Section>>>

export interface Package {
  readonly name: string
  readonly says: string
  /** The name of a lucide icon, in lower case words and dashes. */
  readonly icon: string
  /** The item fields the package is organised by, outermost first. An item with no value for one sits a level up. */
  readonly levels: readonly Level[]
  /** What each section holds here: a sentence for every kind its items are, and for every group within one. */
  readonly sections: Sections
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

/** A control as plain values a form can draw: its title, what it does in a line or two when it says, and its range or
 * its list. */
export type Field = {
  readonly path: string
  readonly title: string
  readonly says?: string
  /** The tab it is shown under, when the item sorts its controls into groups (`meta({ group })`); none shows it above them. */
  readonly group?: string
} & (
  | { readonly type: 'number'; readonly min: number; readonly max: number; readonly step: number; readonly default: number }
  | { readonly type: 'select'; readonly options: readonly string[]; readonly default: string }
)

/** The controls as fields, read from their JSON Schema. Throws on a number without a range and step. */
export function fieldsOf(controls: Controls): Field[] {
  const { properties = {} } = z.toJSONSchema(controls)
  return Object.entries(properties).map(([path, p]) => {
    if (typeof p === 'boolean') throw new Error(`The control "${path}" has no schema.`)
    const title = p.title ?? path
    const said = { ...(p.description ? { says: p.description } : {}), ...(typeof p.group === 'string' ? { group: p.group } : {}) }
    if (p.enum) return { path, title, ...said, type: 'select', options: p.enum.map(String), default: String(p.default) }
    if (p.type !== 'number' || p.minimum === undefined || p.maximum === undefined || p.multipleOf === undefined) {
      throw new Error(`The control "${path}" needs a range and a step.`)
    }
    return { path, title, ...said, type: 'number', min: p.minimum, max: p.maximum, step: p.multipleOf, default: Number(p.default) }
  })
}

/** How far a number control can go now: the least and most it can be set to, the other values as they are. */
export interface Limits {
  readonly min: number
  readonly max: number
  /** Whether the value it has now is one of them. When it is not, `min` and `max` are the least and most of any. */
  readonly allowed: boolean
}

/** For each number control of an item that has rules of its own (`follow` or `allows`), how far it can go now. A value
 * can be set when, once the item has followed it, it is still the value set (the rules did not move it) and the item
 * allows the values. The range is the unbroken run of such values round the one it has now. A control with no value
 * it can be set to has no limits. */
export function limitsOf(item: Item, values: Readonly<Record<string, unknown>>): Record<string, Limits> {
  if (!item.follow && !item.allows) return {}
  const found: Record<string, Limits> = {}
  for (const field of fieldsOf(item.controls)) {
    if (field.type !== 'number') continue
    const at = (k: number) => Math.round((field.min + k * field.step) * 1e9) / 1e9
    const can = (value: number) => {
      const set = { ...values, [field.path]: value }
      const next = item.follow ? item.follow(set) : set
      return next[field.path] === value && (item.allows?.(next) ?? true)
    }
    const steps = Math.round((field.max - field.min) / field.step)
    const ok = Array.from({ length: steps + 1 }, (_, k) => can(at(k)))
    const now = Math.round(((values[field.path] as number) - field.min) / field.step)
    if (ok[now]) {
      let [low, high] = [now, now]
      while (low > 0 && ok[low - 1]) low--
      while (high < steps && ok[high + 1]) high++
      found[field.path] = { min: at(low), max: at(high), allowed: true }
    } else if (ok.includes(true)) {
      found[field.path] = { min: at(ok.indexOf(true)), max: at(ok.lastIndexOf(true)), allowed: false }
    }
  }
  return found
}

const ID = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*$/
const ICON = /^[a-z0-9]+(-[a-z0-9]+)*$/
const LEVELS: readonly string[] = ['kind', 'group'] satisfies Level[]

/** Whether a text is one sentence: no full stop, question or exclamation mark followed by a new sentence. */
export const oneSentence = (text: unknown): boolean => typeof text === 'string' && text.trim() !== '' && text.trim().split(/(?<=[.!?])\s+(?=[A-Z0-9“"'‘(])/).length === 1

/** What breaks the item contract in a package, in sentences. Empty when nothing does. */
export function problems(pkg: Package): string[] {
  const found: string[] = []
  const text = (value: unknown) => typeof value === 'string' && value.trim() !== ''
  if (!text(pkg.name) || !text(pkg.says)) found.push('The package needs a name and a one-line says.')
  else if (!oneSentence(pkg.says)) found.push('The package says what it is in one sentence.')
  if (!text(pkg.icon) || !ICON.test(pkg.icon)) found.push('The package needs an icon: a name in lower case words and dashes.')
  if (!Array.isArray(pkg.levels)) found.push('The package needs its levels: the item fields it is organised by.')
  else for (const level of pkg.levels) if (!LEVELS.includes(level)) found.push(`The level "${level}" is not kind or group.`)
  found.push(...sectionProblems(pkg))
  const seen = new Set<string>()
  for (const item of pkg.items) {
    const label = `Item "${item.id}"`
    if (!ID.test(item.id)) found.push(`${label}: the id must be lower case words and dashes, in parts split by /.`)
    if (seen.has(item.id)) found.push(`${label}: the id is used twice.`)
    seen.add(item.id)
    for (const key of ['name', 'kind', 'says'] as const) if (!text(item[key])) found.push(`${label}: ${key} is missing.`)
    if (text(item.kind) && !Object.hasOwn(KINDS, item.kind)) found.push(`${label}: the kind "${item.kind}" is not one of the kinds (KINDS in @brgv/item).`)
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
      for (const field of fieldsOf(item.controls)) {
        if (field.title === field.path) found.push(`${label}: the control "${field.path}" needs a title.`)
        if (!text(field.says) || field.says!.split(/(?<=[.!?])\s+/).length > 2) found.push(`${label}: the control "${field.path}" needs a says of one or two sentences.`)
      }
    } catch (error) {
      found.push(`${label}: ${(error as Error).message}`)
    }
    if (item.steps) {
      const { control, steps } = item.steps
      const paths = Object.keys(item.controls.shape)
      const options = item.controls.shape[control]?.unwrap()
      if (!(options instanceof z.ZodEnum) || options.options.join() !== steps.map(step => step.value).join()) found.push(`${label}: the step control "${control}" must be a list with one value a step, in the steps' order.`)
      for (const step of steps) if (!text(step.title) || !text(step.says)) found.push(`${label}: the step "${step.value}" needs a title and a one-line says.`)
      const stepped = steps.flatMap(step => [...step.controls, ...(step.pick ? [step.pick.control, ...Object.values(step.pick.controls).flat()] : [])])
      for (const step of steps) {
        if (!step.pick) continue
        const picker = item.controls.shape[step.pick.control]?.unwrap()
        if (!(picker instanceof z.ZodEnum) || picker.options.join() !== Object.keys(step.pick.controls).join()) found.push(`${label}: the picker "${step.pick.control}" must be a list with one value a part, in the parts' order.`)
      }
      for (const path of stepped) if (!paths.includes(path) || path === control) found.push(`${label}: a step lists "${path}", which is not one of the item's other controls.`)
      for (const path of paths) if (path !== control && stepped.filter(p => p === path).length !== 1) found.push(`${label}: the control "${path}" must belong to exactly one step.`)
    }
  }
  return found
}

/** What is wrong with a package's sections: a kind or group its items use with no sentence on what it holds, a
 * sentence for one none uses, or a line longer than a sentence. */
function sectionProblems(pkg: Package): string[] {
  const sections = pkg.sections as Readonly<Record<string, Section | undefined>> | undefined
  if (!sections || typeof sections !== 'object') return ['The package needs its sections: a sentence on what each kind its items are holds, and each group within one.']
  const found: string[] = []
  const used = new Map<string, Set<string>>()
  for (const item of pkg.items) {
    const groups = used.get(item.kind) ?? new Set<string>()
    if (item.group !== undefined) groups.add(item.group)
    used.set(item.kind, groups)
  }
  for (const [kind, groups] of used) {
    const section = sections[kind]
    if (!oneSentence(section?.says)) found.push(`The section "${kind}" needs a says: one sentence on what it holds here.`)
    for (const group of groups) if (!oneSentence(section?.groups?.[group])) found.push(`The group "${group}" of the section "${kind}" needs a sentence in sections on what it holds.`)
    for (const group of Object.keys(section?.groups ?? {})) if (!groups.has(group)) found.push(`sections has a sentence for the group "${group}" of "${kind}", which no item is in.`)
  }
  for (const kind of Object.keys(sections)) if (!used.has(kind)) found.push(`sections has a sentence for "${kind}", which no item is.`)
  return found
}

const SECTIONS_START = '<!-- sections: made from the package\'s sections by `pnpm readmes`; do not edit by hand -->'
const SECTIONS_END = '<!-- /sections -->'

/** A package's sections as its README shows them: a row for each section in the order its items come, and under it
 * a row for each of its groups. */
export function sectionsTable(pkg: Package): string {
  const kinds = [...new Set(pkg.items.map(item => item.kind))]
  const rows = kinds.flatMap(kind => {
    const section = pkg.sections[kind]
    const groups = [...new Set(pkg.items.filter(item => item.kind === kind).flatMap(item => (item.group === undefined ? [] : [item.group])))]
    return [`| \`${kind}\` | ${section?.says ?? ''} |`, ...groups.map(group => `| \`${kind}\` › ${group} | ${section?.groups?.[group] ?? ''} |`)]
  })
  return ['| Section | What it holds |', '|---|---|', ...rows].join('\n')
}

/** A package's README with its sections table made afresh. Throws if the README has lost the table's markers. */
export function withSectionsTable(readme: string, pkg: Package): string {
  const start = readme.indexOf(SECTIONS_START)
  const end = readme.indexOf(SECTIONS_END)
  if (start < 0 || end < start) throw new Error(`${pkg.name}'s README has no sections table markers: ${SECTIONS_START} … ${SECTIONS_END}`)
  return `${readme.slice(0, start + SECTIONS_START.length)}\n\n${sectionsTable(pkg)}\n\n${readme.slice(end)}`
}

/** The first paragraph of a README after its heading: where a package says what it is. */
export const firstParagraph = (readme: string): string => readme.replace(/^#[^\n]*\n+/, '').split(/\n\s*\n/)[0]!.replace(/\s*\n\s*/g, ' ').trim()

const KINDS_START = '<!-- kinds: made from KINDS by `pnpm readmes`; do not edit by hand -->'
const KINDS_END = '<!-- /kinds -->'

/** The kinds as the item contract's README shows them: a row each, with what one item of it is. */
export const kindsTable = (): string => ['| Kind | What one item is |', '|---|---|', ...Object.entries(KINDS).map(([kind, says]) => `| \`${kind}\` | ${says} |`)].join('\n')

/** The item contract's README with its kinds table made afresh. Throws if the README has lost the table's markers. */
export function withKindsTable(readme: string): string {
  const start = readme.indexOf(KINDS_START)
  const end = readme.indexOf(KINDS_END)
  if (start < 0 || end < start) throw new Error(`The README has no kinds table markers: ${KINDS_START} … ${KINDS_END}`)
  return `${readme.slice(0, start + KINDS_START.length)}\n\n${kindsTable()}\n\n${readme.slice(end)}`
}
