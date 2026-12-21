/* @brgv/cli as a package swatch shows (D-050): the declaration the gate loads, and each command, with its arguments as
   controls. Only an argument with a list of values is a control; the choices and a demo's text are free, so the docs
   give them by their schema, never as a made-up example. Nothing here reads a file: it runs in a browser. */
import { NO_CONTROLS, controlsFor, z } from '@brgv/item'
import type { Docs, Item, Level, Package, Prop, Sections } from '@brgv/item'
import * as thread from '@brgv/thread'
import { FUNCTIONS, PACKAGES, argumentsOf, byGate, byHand, declaration, lineOf, type Declaration, type Fn, type FunctionName, type PackageName } from './declaration.ts'

export const name = '@brgv/cli'
export const says = 'The brgv command: what an agent may do to the garden, and the checks its work must pass.'
export const icon = 'terminal'
export const levels: readonly Level[] = ['kind', 'group']
export const sections: Sections = {
  declaration: { says: 'What the command declares to Hyperbase’s gate: every function, its arguments, and what it needs.' },
  command: {
    says: 'Each command, its arguments as controls, the line a person types and the line the gate runs.',
    groups: {
      Read: 'Commands that read the garden and change nothing.',
      Write: 'Commands that change one file of thread, or one line of it.',
      Check: 'Commands that judge a package, pass or fail.',
      World: "Commands that work on a world, or on an element for one: a draft in the checkout, drawn and saved on brgv.io's server.",
    },
  },
}

/** The packages the command works on, as a viewer has them loaded, by short name. */
export const GARDEN: Readonly<Record<PackageName, Package>> = { thread }

/** One command as an item draws it: which function, and the arguments its controls set. */
export interface CommandData {
  readonly fn: FunctionName
  readonly args: Readonly<Record<string, string>>
}

const COMPONENT = 'component/'
const IDS = thread.items.map(item => item.id)
const COMPONENTS = IDS.filter(id => id.startsWith(COMPONENT)).map(id => id.slice(COMPONENT.length))

/** The arguments a control can set: each one's title, every value it can take, and the one it starts at. A function
 * whose schema lists its own values for one (check takes the apps too) has those instead. */
const LISTS: Readonly<Record<string, { title: string; values: readonly string[]; value: string }>> = {
  package: { title: 'Package', values: PACKAGES, value: 'thread' },
  id: { title: 'Item', values: IDS, value: 'component/toggle' },
  component: { title: 'Component', values: COMPONENTS, value: 'toggle' },
}

type Schema = { description?: string; type?: string; enum?: unknown[]; pattern?: string; $ref?: string; properties?: Record<string, Schema>; required?: string[] }
const schemaOf = (f: Fn) => argumentsOf(f) as Schema

export const idOf = (f: Fn) => `command/${f.command.join('-')}`
const firstSentence = (text: string) => text.split(/(?<=\.)\s+/)[0]

function commandItem(f: Fn): Item<CommandData> {
  const keys = f.words.filter(key => key in LISTS)
  const data: CommandData = { fn: f.name as FunctionName, args: Object.fromEntries(keys.map(key => [key, LISTS[key].value])) }
  const properties = schemaOf(f).properties ?? {}
  const valuesOf = (key: string) => (properties[key].enum as string[] | undefined) ?? LISTS[key].values
  return {
    id: idOf(f),
    name: lineOf(f),
    kind: 'command',
    group: f.group,
    says: firstSentence(f.description),
    data,
    controls: controlsFor(data, Object.fromEntries(keys.map(key => [
      `args.${key}`,
      z.enum(valuesOf(key) as [string, ...string[]]).meta({ title: LISTS[key].title, description: properties[key].description }),
    ]))),
  }
}

const declarationItem: Item<Declaration> = {
  id: 'declaration',
  name: 'Declaration',
  kind: 'declaration',
  says: 'What brgv capabilities --json prints and the gate loads: every function, its arguments, whether it is safe to repeat, its level and its needs.',
  data: declaration(),
  controls: NO_CONTROLS,
}

export const items: readonly Item[] = [declarationItem, ...FUNCTIONS.map(commandItem)]

/** An argument's type as a person reads it. */
function typeOf(p: Schema): string {
  if (p.enum) return p.enum.map(v => JSON.stringify(v)).join(' | ')
  if (p.type === 'object') return '{ [prop]: pick | range }'
  if (p.$ref) return 'JSON'
  return p.type ?? 'unknown'
}

/** A command's arguments as props, from their JSON Schema, with how a person gives each. */
function propsOf(f: Fn): Prop[] {
  const schema = schemaOf(f)
  return Object.entries(schema.properties ?? {}).map(([key, p]) => {
    const word = f.words.indexOf(key as never)
    const by = f.stdin?.arg === key ? 'By hand, it comes on stdin.' : word >= 0 ? `By hand, word ${word + 1}.` : ''
    return {
      name: key,
      type: typeOf(p),
      ...(p.enum ? { values: p.enum.map(String) } : {}),
      required: schema.required?.includes(key) ?? false,
      says: [p.description, by].filter(Boolean).join(' '),
    }
  })
}

/** Where each function's code is. */
const SOURCE: Readonly<Record<FunctionName, string>> = {
  item_list: 'packages/cli/src/commands/item.ts',
  item_show: 'packages/cli/src/commands/item.ts',
  item_choices: 'packages/cli/src/commands/choices.ts',
  demo_write: 'packages/cli/src/commands/demo.ts',
  check: 'packages/cli/src/commands/check.ts',
  world_create: 'packages/cli/src/commands/plan.ts',
  world_open: 'packages/cli/src/commands/world.ts',
  world_set: 'packages/cli/src/commands/world.ts',
  world_still: 'packages/cli/src/commands/world.ts',
  world_round_save: 'packages/cli/src/commands/world.ts',
  world_ship: 'packages/cli/src/commands/ship.ts',
  element_register: 'packages/cli/src/commands/element.ts',
  element_push: 'packages/cli/src/commands/element.ts',
  element_still: 'packages/cli/src/commands/element.ts',
  element_show: 'packages/cli/src/commands/element.ts',
  world_plan_register: 'packages/cli/src/commands/plan.ts',
  world_plan_show: 'packages/cli/src/commands/plan.ts',
}

/** How to run each command, by hand and by the gate, with its arguments as a table of props. */
export const docs = async (): Promise<Readonly<Record<string, Docs>>> => ({
  declaration: {
    import: 'pnpm brgv capabilities --json',
    parts: [],
    examples: [
      { label: 'As the gate loads it', code: 'pnpm exec brgv capabilities --json' },
      { label: 'In code', code: "import { declaration } from '@brgv/cli'\n\nconst declared = declaration()" },
    ],
    tokens: [],
    source: 'packages/cli/src/declaration.ts',
  },
  ...Object.fromEntries(FUNCTIONS.map(f => {
    const item = items.find(i => i.id === idOf(f)) as Item<CommandData>
    return [idOf(f), {
      import: byHand(f, {}),
      parts: [{ name: lineOf(f), attributes: [], props: propsOf(f) }],
      examples: [
        { label: 'By hand', code: byHand(f, item.data.args) },
        { label: 'By the gate', code: byGate(f, item.data.args) },
      ],
      tokens: [],
      source: SOURCE[f.name as FunctionName],
    } satisfies Docs]
  })),
})
