/* What the app's wheel turns through: home, then each thing the brgv command does, from its declaration. A command
   holds its arguments and a way to run it; an argument with values holds them, to pick from: a list the declaration
   gives, or thread's own components and items, by their sections and groups. The app shows the command and nothing
   else: the garden itself is swatch's to show, and the work agents do on it is Hyperbase's. */
import type { Item, Level, Package } from '@brgv/item'
import * as thread from '@brgv/thread'
import { FUNCTIONS, argumentsOf, type Fn } from '../declaration.ts'

export interface Node {
  /** Unique among its siblings. */
  readonly id: string
  readonly name: string
  readonly says?: string
  /** For a command, and everything in it: the function it runs. */
  readonly fn?: Fn
  /** For an argument, and its values: the argument's name. */
  readonly arg?: string
  /** For a value: what picking it gives its argument. */
  readonly value?: string
  /** An argument's own entry in its command, which shows the value picked for it. */
  readonly argument?: boolean
  /** An argument given as text on stdin, written in an editor: JSON, or the text itself. */
  readonly edit?: 'json' | 'text'
  /** An argument the app cannot fill yet, such as a component's name or text given on stdin. */
  readonly later?: boolean
  readonly children: readonly Node[]
}

/** The id of the bar's home entry, and of a command's entry that runs it. */
export const HOME = '#home'
export const RUN = '#run'

interface Prop {
  readonly description?: string
  readonly enum?: readonly string[]
}

// thread is the one package the commands take (PACKAGES in declaration.ts), so its items are the values to pick.
const THREAD = thread as unknown as Package

/** Items under one level after another, as swatch lists them: a section, then a group, then the items, each item a
 * value its argument takes. An item with no value for a level sits one level up. */
function under(items: readonly Item[], [level, ...deeper]: readonly Level[], fn: Fn, arg: string, valueOf: (item: Item) => string): Node[] {
  if (!level) return items.map(item => ({ id: item.id, name: item.name, says: item.says, fn, arg, value: valueOf(item), children: [] }))
  const values = new Map<string | undefined, Item[]>()
  for (const item of items) values.set(item[level], [...(values.get(item[level]) ?? []), item])
  return [...values].flatMap(([value, held]) => {
    if (value === undefined) return under(held, deeper, fn, arg, valueOf)
    const section = THREAD.sections[held[0]!.kind]
    const says = level === 'kind' ? section?.says : section?.groups?.[value]
    return [{ id: value, name: value, says, fn, arg, children: under(held, deeper, fn, arg, valueOf) }]
  })
}

/** The values of an argument the declaration gives no list for, when the app can offer them: thread's components by
 * their file names, grouped as swatch groups them; and every item by its id, by section and group. */
function valuesOf(fn: Fn, arg: string): Node[] | undefined {
  if (arg === 'component') {
    const components = THREAD.items.filter(item => item.kind === 'component')
    return under(components, ['group'], fn, arg, item => (item.data as { component: string }).component)
  }
  if (arg === 'id') return under(THREAD.items, THREAD.levels, fn, arg, item => item.id)
  return undefined
}

/** The item id of a component, by its file name: `button-group` is `component/button-group`. */
export const idOfComponent = (component: string) =>
  THREAD.items.find(item => item.kind === 'component' && (item.data as { component: string }).component === component)?.id

/** A command's arguments, each holding its values when it has them, then the entry that runs it. */
function argumentsFor(fn: Fn): Node[] {
  const schema = argumentsOf(fn) as { properties?: Record<string, Prop> }
  const args = Object.entries(schema.properties ?? {}).map(([arg, prop]): Node => {
    const values = prop.enum?.map(value => ({ id: value, name: value, fn, arg, value, children: [] })) ?? valuesOf(fn, arg)
    const edit = fn.stdin?.arg === arg ? fn.stdin.as : undefined
    return { id: arg, name: arg, says: prop.description, fn, arg, argument: true, ...(edit ? { edit } : {}), later: !values && !edit, children: values ?? [] }
  })
  return [...args, { id: RUN, name: '▶ run', says: `Runs ${fn.command.join(' ')} with these arguments.`, fn, children: [] }]
}

/** Home, then the commands, in the declaration's order: reading, writing, then checking. */
export const treeOf = (): Node[] => [
  { id: HOME, name: 'home', says: 'Product engineer. Thinking in systems; building with agents.', children: [] },
  ...FUNCTIONS.map(f => {
    const fn = f as unknown as Fn
    return { id: fn.name, name: fn.command.join(' '), says: fn.description, fn, children: argumentsFor(fn) }
  }),
]
