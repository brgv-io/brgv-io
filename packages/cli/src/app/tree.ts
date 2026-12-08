/* What the app's wheel turns through: home, then each thing the brgv command does, from its declaration. The app
   shows the command and nothing else: the garden itself is swatch's to show, and the work agents do on it is
   Hyperbase's. */
import { FUNCTIONS, type Fn } from '../declaration.ts'

export interface Node {
  /** Unique among its siblings. */
  readonly id: string
  readonly name: string
  readonly says?: string
  /** For a command: the function it runs, which the page beside the wheel shows. */
  readonly fn?: Fn
  readonly children: readonly Node[]
}

/** The id of the bar's home entry. */
export const HOME = '#home'

/** Home, then the commands, in the declaration's order: reading, writing, then checking. */
export const treeOf = (): Node[] => [
  { id: HOME, name: 'home', says: 'Product engineer. Thinking in systems; building with agents.', children: [] },
  ...FUNCTIONS.map(f => ({ id: f.name, name: f.command.join(' '), says: f.description, fn: f as unknown as Fn, children: [] })),
]
