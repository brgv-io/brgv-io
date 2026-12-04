import type { Item, Package } from '@brgv/thread'
import { PACKAGES } from '@/packages'

/** The package's address: `@brgv/motifs` is at `/motifs`. */
export const slugOf = (pkg: Package) => pkg.name.split('/').pop() as string

export const hrefOf = (pkg: Package, item: Item) => `/${slugOf(pkg)}/${item.id}`

export function findItem(slug: string, id: string): { pkg: Package; item: Item } | undefined {
  const pkg = PACKAGES.find(p => slugOf(p) === slug)
  const item = pkg?.items.find(i => i.id === id)
  return pkg && item && { pkg, item }
}

export const allItems = () => PACKAGES.flatMap(pkg => pkg.items.map(item => ({ pkg, item })))
