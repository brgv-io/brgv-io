/* The element contract (W-015, W-016): what every element version in the library says about itself, and the check
   that holds it to that. The library is motifs' (`@brgv/motifs`, one folder per element, one per version inside),
   and motifs imports this, never the other way round. Nothing here draws: an element's drawing is its own, in its
   own folder, and a version only says where it is (`drawing`), so reading the contract never loads it. */
import { z } from 'zod'
import { controlsFor, oneSentence, type Control, type Item, type Step } from '@brgv/item'
import type { Drawing } from './drawing.ts'
import type { Land } from './land.ts'
import { ELEMENT_ID, type Placed } from './record.ts'
import { sentencesOf } from './sentences.ts'

/** Where an element can go. Only Terrain is used so far (W-033). */
export const PLACES = {
  terrain: 'In Terrain, where it helps build the land.',
  station: 'At a station, standing on the land.',
  path: "On the path's surface.",
} as const
export type Place = keyof typeof PLACES

/** What an element does to the land, and so what one may need done before it (W-015). `gives` says it of the element
 * that does it; `needed` and `does` are the words a wrong order is said in: "Sand needs a shape under it: nothing
 * before it in Terrain shapes the land." */
export const LAYERS = {
  shape: { gives: 'It shapes the land: how high the ground is, and which way it slopes.', needed: 'a shape under it', does: 'shapes the land' },
  cover: { gives: 'It covers the land, as sand or grass does.', needed: 'a cover under it', does: 'covers the land' },
  things: { gives: 'It stands things on the land, such as rocks or trees.', needed: 'things standing on the land', does: 'stands things on the land' },
  air: { gives: 'It fills the air over the land with light and haze.', needed: 'the air over the land filled', does: 'fills the air over the land' },
} as const
export type Layer = keyof typeof LAYERS

/** One stage of making an element, as the item contract's `Step`: its value, its title, one line on what it makes,
 * and the paths of the settings that are its own. Every setting belongs to exactly one stage: to its `controls`, or
 * to one slot of its `pick`. */
export interface Stage extends Omit<Step, 'pick'> {
  readonly pick?: StagePick
}

/** When a stage sets the same few settings for each of several slots (a seed for each blob), one slot at a time: a
 * viewer shows a picker, then only the picked slot's settings. Which slot is picked is the viewer's and is never in a
 * record: a record holds every slot's settings, picked or not. */
export interface StagePick {
  /** What the picker is called, and one or two sentences on what it picks. */
  readonly title: string
  readonly says: string
  /** For each slot, by its name, the paths of the settings that are that slot's, in order. Two slots or more. */
  readonly slots: Readonly<Record<string, readonly string[]>>
}

/** What making an element gives. */
export interface Made<Part = unknown> {
  /** The land as this element leaves it, for the next one in the stack. An element that does not shape the land
   * hands on the land it was given. */
  readonly land: Land
  /** Its own part of the world, as plain data its drawing draws. */
  readonly part: Part
}

/** One version of an element (W-012): Dunes v1. It is frozen when it merges (W-016); a change after that is a new
 * version in its own folder, with a conversion step from this one. */
export interface ElementVersion<Settings = any, Part = unknown> {
  /** Who it is. The id is the element's, the same in every version: lower case words and dashes. */
  readonly id: string
  readonly name: string
  /** One sentence on what it is. */
  readonly says: string
  /** 1 for v1. */
  readonly version: number
  /** Where it can go. */
  readonly places: readonly Place[]
  /** Its settings: a strict Zod object, nested as it likes, whose every leaf is a control as the item contract means
   * one: a number with a range and a step, or one of a list, with a title and a says. A record's placed element is
   * held to it. */
  readonly settings: z.ZodObject
  /** The settings a newly placed one starts with. */
  readonly defaults: Settings
  /** The stages it is made in, in order, each owning its part of the settings. */
  readonly stages: readonly Stage[]
  /** What must be done to the land before it, by the elements placed before it. */
  readonly needs: readonly Layer[]
  /** What it does to the land. */
  readonly gives: readonly Layer[]
  /** How it is made: from its settings and the land as the elements before it left it, it makes its part and hands
   * the land on. The same settings and the same land always give the same result: seeds, never chance, no clock, and
   * nothing read from outside. With a `stage` (one of its stages' values) it is made only that far, to be seen
   * part-made; without one it is made whole, which is how a stack makes it. */
  make(settings: Settings, land: Land, stage?: string): Made<Part>
  /** How its part is drawn: its drawing, loaded when first asked for, so reading the contract, checking a record and
   * listing the library never load drawing code. The drawing is the version's own, in its own folder. */
  drawing(): Promise<Drawing<Part>>
  /** The conversion step from the version before: that version's settings in, this version's out. Small and plain.
   * A first version has none. It is kept when this version is pruned (W-032). */
  from?(previous: Record<string, unknown>): Settings
}

/** What is left of a version once it is pruned (W-021): its drawing code and its schema are gone, and a world can no
 * longer be drawn or checked on it. Its name stays, so a round that used it can say what it needs, and its conversion
 * step stays, so that round can still be brought up to a later version (W-032). */
export interface Pruned {
  readonly id: string
  readonly name: string
  readonly version: number
  readonly pruned: true
  from?(previous: Record<string, unknown>): Record<string, unknown>
}

export const isPruned = (version: ElementVersion | Pruned): version is Pruned => 'pruned' in version && version.pruned === true

/** "Dunes v1". */
export const labelOf = (version: { readonly name: string; readonly version: number }): string => `${version.name} v${version.version}`

/** One setting of an element version: a leaf of its settings, by its path, such as `blobs.count`. */
export interface Setting {
  readonly path: string
  readonly control: z.ZodType
}

/** One key of a settings object: letters and digits, so a path's dots are only ever between keys. */
const KEY = /^[a-zA-Z0-9]+$/

/** An element version's settings, leaf by leaf in the order they are written, and the paths of the objects among
 * them that are not strict ('' is the settings themselves). */
function walk(schema: z.ZodObject, prefix: readonly string[] = []): { settings: Setting[]; loose: string[] } {
  const found = { settings: [] as Setting[], loose: schema.def.catchall instanceof z.ZodNever ? [] : [prefix.join('.')] }
  for (const [key, child] of Object.entries(schema.shape)) {
    if (child instanceof z.ZodObject) {
      const inner = walk(child, [...prefix, key])
      found.settings.push(...inner.settings)
      found.loose.push(...inner.loose)
    } else found.settings.push({ path: [...prefix, key].join('.'), control: child as z.ZodType })
  }
  return found
}

/** An element version's settings, leaf by leaf, in the order they are written. */
export const settingsOf = (version: Pick<ElementVersion, 'settings'>): Setting[] => walk(version.settings).settings

const text = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''
const among = (names: object) => Object.keys(names).join(', ')

/** What breaks the element contract in one version, in sentences. Empty when nothing does. */
export function elementProblems(version: ElementVersion): string[] {
  const found: string[] = []
  const label = text(version.name) && Number.isInteger(version.version) ? labelOf(version) : `The element "${String(version.id)}"`
  if (!text(version.id) || !ELEMENT_ID.test(version.id)) found.push(`${label}: the id must be lower case words and dashes, such as dunes.`)
  if (!text(version.name)) found.push(`${label}: the name is missing.`)
  if (!oneSentence(version.says)) found.push(`${label}: says must be one sentence on what it is.`)
  if (!Number.isInteger(version.version) || version.version < 1) found.push(`${label}: the version must be a whole number, 1 or more.`)

  const listed = (values: unknown, names: object, least: number, what: string, each: string) => {
    if (!Array.isArray(values) || values.length < least) return void found.push(`${label}: it must say ${what}: ${least ? 'one or more' : 'any'} of ${among(names)}.`)
    for (const value of values) if (!Object.hasOwn(names, String(value))) found.push(`${label}: "${String(value)}" is not ${each}: ${among(names)}.`)
    if (new Set(values).size !== values.length) found.push(`${label}: it says ${what} with the same one twice.`)
  }
  listed(version.places, PLACES, 1, 'where it can go', 'a place an element can go')
  listed(version.gives, LAYERS, 1, 'what it gives the land', 'something an element gives the land')
  listed(version.needs, LAYERS, 0, 'what it needs before it', 'something an element needs')

  let paths: string[] = []
  if (!(version.settings instanceof z.ZodObject)) found.push(`${label}: its settings must be a Zod object.`)
  else {
    const { settings, loose } = walk(version.settings)
    paths = settings.map(setting => setting.path)
    for (const path of loose) found.push(`${label}: its settings${path ? ` at "${path}"` : ''} must be a strict object, so a setting it does not have is refused.`)
    for (const { path, control } of settings) {
      if (!path.split('.').every(key => KEY.test(key))) found.push(`${label}: the setting "${path}" must be named in letters and digits only.`)
      const json = control instanceof z.ZodNumber || control instanceof z.ZodEnum ? z.toJSONSchema(control) : null
      const fits = json && (Array.isArray(json.enum) || (json.type === 'number' && json.minimum !== undefined && json.maximum !== undefined && json.multipleOf !== undefined))
      if (!fits) found.push(`${label}: the setting "${path}" must be a number with a range and a step, or one of a list.`)
      if (!text(json?.title)) found.push(`${label}: the setting "${path}" needs a title.`)
      if (!text(json?.description) || json.description.split(/(?<=[.!?])\s+/).length > 2) found.push(`${label}: the setting "${path}" needs a says of one or two sentences.`)
    }
    const parsed = version.settings.safeParse(version.defaults)
    if (!parsed.success) {
      found.push(...sentencesOf(parsed.error, version.defaults, {
        whole: `${label}'s defaults`,
        part: path => `${label}'s default for "${path}"`,
        unknown: path => `${label}'s defaults hold "${path}", which is not one of its settings.`,
      }))
    }
  }

  if (!Array.isArray(version.stages) || version.stages.length === 0) found.push(`${label}: it needs its stages, at least one.`)
  else {
    const stages = version.stages.filter(stage => typeof stage === 'object' && stage !== null)
    if (stages.length < version.stages.length) found.push(`${label}: each of its stages must be an object: a value, a title, a says and its settings.`)
    const values = stages.map(stage => stage.value)
    for (const stage of stages) {
      if (!text(stage.value) || !ELEMENT_ID.test(stage.value)) found.push(`${label}: the stage "${String(stage.value)}" must be named in lower case words and dashes.`)
      if (values.filter(value => value === stage.value).length > 1) found.push(`${label}: the stage "${stage.value}" is there twice.`)
      if (!text(stage.title) || !text(stage.says)) found.push(`${label}: the stage "${stage.value}" needs a title and a one-line says.`)
      for (const path of stage.controls ?? []) if (!paths.includes(path)) found.push(`${label}: the stage "${stage.value}" lists "${path}", which is not one of its settings.`)
      if (stage.pick !== undefined) found.push(...pickProblems(stage.pick, `${label}: the stage "${stage.value}"`, paths))
    }
    const staged = stages.flatMap(stage => [...(stage.controls ?? []), ...slotsOf(stage.pick).flatMap(([, slot]) => slot)])
    for (const path of paths) if (staged.filter(each => each === path).length !== 1) found.push(`${label}: the setting "${path}" must belong to exactly one stage.`)
  }

  if (typeof version.make !== 'function') found.push(`${label}: it needs make: how it is made from its settings and the land so far.`)
  if (typeof version.drawing !== 'function') found.push(`${label}: it needs drawing: where its drawing is, to load when it is drawn.`)
  if (version.version === 1 && version.from) found.push(`${label}: a first version has no conversion step.`)
  if (version.version > 1 && typeof version.from !== 'function') found.push(`${label}: it needs its conversion step, from: v${version.version - 1}'s settings in, its own out.`)
  return [...new Set(found)]
}

/** A pick's slots, each with its settings' paths; none when there is no pick, or it is not in the shape of one. */
const slotsOf = (pick: StagePick | undefined): [string, readonly string[]][] =>
  typeof pick?.slots === 'object' && pick.slots !== null ? Object.entries(pick.slots).map(([name, slot]) => [name, Array.isArray(slot) ? slot : []]) : []

/** What is wrong with a stage's pick: `where` names the stage, `paths` are the element's settings. */
function pickProblems(pick: StagePick, where: string, paths: readonly string[]): string[] {
  const found: string[] = []
  if (typeof pick !== 'object' || pick === null) return [`${where} has a pick that is not an object: a title, a says and its slots.`]
  if (!text(pick.title)) found.push(`${where} has a pick with no title.`)
  if (!text(pick.says) || pick.says.split(/(?<=[.!?])\s+/).length > 2) found.push(`${where} has a pick that needs a says of one or two sentences.`)
  const slots = slotsOf(pick)
  if (slots.length < 2) found.push(`${where} has a pick with fewer than two slots: a pick chooses one of several.`)
  for (const [name, slot] of slots) {
    if (!KEY.test(name)) found.push(`${where} has a slot "${name}", which must be named in letters and digits only.`)
    if (slot.length === 0) found.push(`${where} has a slot "${name}" with no settings.`)
    for (const path of slot) if (!paths.includes(path)) found.push(`${where} lists "${path}" in its slot "${name}", which is not one of its settings.`)
  }
  return found
}

/** A new placing of an element version, with its defaults: what "+ Add element" adds to Terrain. */
export const placed = (version: ElementVersion): Placed => ({ element: version.id, version: version.version, settings: structuredClone(version.defaults) })

/** What an element version's swatch item holds: a placing of the version, as a record holds one (its id, its version
 * and its settings), and what is the viewer's and never in a record: the stage shown, and for each stage with a pick,
 * by the stage's value, the slot picked. */
export interface ElementData<Settings = any> {
  readonly element: string
  readonly version: number
  readonly stage: string
  readonly picked?: Readonly<Record<string, string>>
  readonly settings: Settings
}

/** An element version as a swatch item (W-015): its settings as the item's controls and its stages as the item's
 * `steps`, so swatch shows its page with its own stepper. The stage shown is the item's `stage` control; the settings
 * sit under `settings`, so a control's path is `settings.` and the setting's own. A stage's pick becomes the step's:
 * its picker is the control `picked.` and the stage's value, a list of the slots' names. Give it a version that keeps
 * the contract. */
export function itemOf<Settings>(version: ElementVersion<Settings>): Item<ElementData<Settings>> {
  const picking = version.stages.filter(each => each.pick)
  const data: ElementData<Settings> = {
    element: version.id,
    version: version.version,
    stage: version.stages[0]!.value,
    ...(picking.length ? { picked: Object.fromEntries(picking.map(each => [each.value, Object.keys(each.pick!.slots)[0]!])) } : {}),
    settings: version.defaults,
  }
  const stage = z.enum(version.stages.map(each => each.value) as [string, ...string[]]).meta({ title: 'Stage', description: `Which stage of making ${version.name} is shown.` })
  const pickers = picking.map(each => [`picked.${each.value}`, z.enum(Object.keys(each.pick!.slots) as [string, ...string[]]).meta({ title: each.pick!.title, description: each.pick!.says })] as const)
  const settings = settingsOf(version).map(({ path, control }) => [`settings.${path}`, control as Control] as const)
  const under = (paths: readonly string[]) => paths.map(path => `settings.${path}`)
  return {
    id: `${version.id}/v${version.version}`,
    name: labelOf(version),
    kind: 'element',
    says: version.says,
    data,
    controls: controlsFor(data, { stage, ...Object.fromEntries(pickers), ...Object.fromEntries(settings) }),
    steps: {
      control: 'stage',
      steps: version.stages.map(each => ({
        value: each.value,
        title: each.title,
        says: each.says,
        controls: under(each.controls),
        ...(each.pick ? { pick: { control: `picked.${each.value}`, controls: Object.fromEntries(Object.entries(each.pick.slots).map(([name, slot]) => [name, under(slot)])) } } : {}),
      })),
    },
  }
}
