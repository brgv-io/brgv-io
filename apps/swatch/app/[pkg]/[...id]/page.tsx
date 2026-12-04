import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Viewer } from '@/components/Viewer'
import { allItems, findItem, slugOf } from '@/lib/items'

type Props = { params: Promise<{ pkg: string; id: string[] }> }

export const dynamicParams = false

export function generateStaticParams() {
  return allItems().map(({ pkg, item }) => ({ pkg: slugOf(pkg), id: item.id.split('/') }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { pkg, id } = await params
  return { title: `${findItem(pkg, id.join('/'))?.item.name} · swatch` }
}

export default async function Page({ params }: Props) {
  const { pkg, id } = await params
  const path = id.join('/')
  const found = findItem(pkg, path)
  if (!found) notFound()
  const docs = (await found.pkg.docs?.())?.[path]
  return <Viewer key={`${pkg}/${path}`} pkg={pkg} id={path} docs={docs} />
}
