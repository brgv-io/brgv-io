import type { Item, Level, Package } from '@brgv/item'
import { hrefOf, slugOf } from '@/lib/items'

/** One entry of the hierarchy at any level: a package, a value of one of its levels, or an item, which has an `href`. */
export interface Node {
  /** Unique among its siblings. */
  readonly id: string
  readonly name: string
  readonly says?: string
  readonly icon?: string
  readonly href?: string
  readonly children: readonly Node[]
}

/** What the package says a section, or a group within one, holds. */
function saysOf(pkg: Package, level: Level, value: string, item: Item): string | undefined {
  const section = pkg.sections[item.kind]
  return level === 'kind' ? section?.says : section?.groups?.[value]
}

/** The items under one level after another, each level's entries with what the package says they hold. An item with
 * no value for a level sits one level up. */
function under(pkg: Package, items: readonly Item[], [level, ...deeper]: readonly Level[]): Node[] {
  if (!level) return items.map(item => ({ id: item.id, name: item.name, says: item.says, href: hrefOf(pkg, item), children: [] }))
  const values = new Map<string | undefined, Item[]>()
  for (const item of items) values.set(item[level], [...(values.get(item[level]) ?? []), item])
  return [...values].flatMap(([value, held]) =>
    value === undefined ? under(pkg, held, deeper) : [{ id: value, name: value, says: saysOf(pkg, level, value, held[0]!), children: under(pkg, held, deeper) }],
  )
}

/** The one hierarchy every navigation layout draws: packages, then each package's own levels, down to its items. */
export const treeOf = (packages: readonly Package[]): Node[] =>
  packages.map(pkg => ({ id: slugOf(pkg), name: pkg.name, says: pkg.says, icon: pkg.icon, children: under(pkg, pkg.items, pkg.levels) }))

/** The nodes from a package down to the item at `href`; empty when nothing is there. */
export function pathTo(nodes: readonly Node[], href: string): Node[] {
  for (const node of nodes) {
    if (node.href === href) return [node]
    const rest = pathTo(node.children, href)
    if (rest.length) return [node, ...rest]
  }
  return []
}
