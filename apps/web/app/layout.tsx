import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { colourOf } from '@brgv/thread'
import { openGraph, site } from '@/lib/site'
import './globals.css'

// The defaults every page starts from. The pictures and icons are files in app/ (see lib/site.ts for where each comes
// from); Next.js writes their tags. The canonical address is each page's own, so it is set in the page, not here.
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
  applicationName: site.name,
  openGraph,
  twitter: { card: 'summary_large_image', title: site.name, description: site.description },
  appleWebApp: { title: site.name, statusBarStyle: 'black' },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: colourOf('background'),
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={{ background: colourOf('background') }}>
      <body>{children}</body>
    </html>
  )
}
