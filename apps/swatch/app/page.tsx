import { redirect } from 'next/navigation'
import { allItems, hrefOf } from '@/lib/items'

export default function Home() {
  const [first] = allItems()
  if (!first) return <p className="p-4 type-body">No packages to show.</p>
  redirect(hrefOf(first.pkg, first.item))
}
