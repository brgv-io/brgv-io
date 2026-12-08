/* The hierarchy the app's wheel menu turns through: the bar's entries (home, then each package), each package's own
   levels, down to its items. The same shape swatch draws in apps/swatch/lib/tree.ts, so a person meets one garden. */
import type { Item, Level, Package } from '@brgv/item'
import { shortName } from '../read.ts'

export interface Node {
  /** Unique among its siblings. */
  readonly id: string
  readonly name: string
  readonly says?: string
  /** For an item: its package and the item itself, which the page beside the menu shows. */
  readonly item?: { readonly pkg: Package; readonly item: Item }
  readonly children: readonly Node[]
}

/** The id of the bar's home entry, and of a bar entry's card: the first entry of its wheel. */
export const HOME = '#home'
export const CARD = '#card'

function saysOf(pkg: Package, level: Level, value: string, item: Item): string | undefined {
  const section = pkg.sections[item.kind]
  return level === 'kind' ? section?.says : section?.groups?.[value]
}

/** The items under one level after another. An item with no value for a level sits one level up. */
function under(pkg: Package, items: readonly Item[], [level, ...deeper]: readonly Level[]): Node[] {
  if (!level) return items.map(item => ({ id: item.id, name: item.name, says: item.says, item: { pkg, item }, children: [] }))
  const values = new Map<string | undefined, Item[]>()
  for (const item of items) values.set(item[level], [...(values.get(item[level]) ?? []), item])
  return [...values].flatMap(([value, held]) =>
    value === undefined ? under(pkg, held, deeper) : [{ id: value, name: value, says: saysOf(pkg, level, value, held[0]!), children: under(pkg, held, deeper) }],
  )
}

/** The bar: home, then a package each. A package's wheel starts with its card. */
export const treeOf = (packages: readonly Package[]): Node[] => [
  { id: HOME, name: 'home', says: 'Product engineer. Thinking in systems; building with agents.', children: [] },
  ...packages.map(pkg => {
    const name = shortName(pkg)
    const card: Node = { id: CARD, name, says: pkg.says, children: [] }
    return { id: name, name, says: pkg.says, children: [card, ...under(pkg, pkg.items, pkg.levels)] }
  }),
]
