import type { Metadata } from 'next'
import { Intro } from '@brgv/logo/loading'
import { Cycle } from '@/components/Cycle'
import { openGraph, site } from '@/lib/site'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: { ...openGraph, url: '/' },
}

// Tells search engines the site's name is brgv, so results show it rather than the address.
const jsonLd = { '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: `${site.url}/` }

export default function Home() {
  return (
    <>
      <Intro />
      <main>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
        <Cycle />
      </main>
    </>
  )
}
