import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ShippedWorld } from '@/components/ShippedWorld'
import { shippedWorld, shippedWorlds } from '@/lib/shipped'

/* A shipped world's own page, /worlds/<world>: its newest shipped version, drawn from git (W-011). It is unlisted: no
   page links to it, it is not in the sitemap, and it asks search engines not to index it or follow it. robots.txt still
   lets them in, so they read that. Only shipped worlds have a page; any other address is not found. */

type Params = { params: Promise<{ world: string }> }

export const dynamicParams = false

export function generateStaticParams() {
  return shippedWorlds().map(each => ({ world: each.world }))
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const shipped = shippedWorld((await params).world)
  return {
    title: shipped ? `${shipped.name} v${shipped.version}` : undefined,
    robots: { index: false, follow: false },
  }
}

export default async function WorldPage({ params }: Params) {
  const shipped = shippedWorld((await params).world)
  if (!shipped) notFound()
  return (
    <main className="shipped">
      <ShippedWorld record={shipped.record} />
      <h1 className="shipped-name">
        {shipped.name} <span>v{shipped.version}</span>
      </h1>
    </main>
  )
}
