/* What the app's wheel turns through: home, then each thing the brgv command does, from its declaration. A command
   holds its arguments and a way to run it; an argument with a list of values holds them, to pick from. The app shows
   the command and nothing else: the garden itself is swatch's to show, and the work agents do on it is Hyperbase's. */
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

/** A command's arguments, each holding its values when it has a list of them, then the entry that runs it. */
function argumentsFor(fn: Fn): Node[] {
  const schema = argumentsOf(fn) as { properties?: Record<string, Prop> }
  const args = Object.entries(schema.properties ?? {}).map(([arg, prop]): Node => ({
    id: arg,
    name: arg,
    says: prop.description,
    fn,
    arg,
    later: !prop.enum,
    children: (prop.enum ?? []).map(value => ({ id: value, name: value, fn, arg, value, children: [] })),
  }))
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
