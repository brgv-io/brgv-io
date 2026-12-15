import type { Metadata, Viewport } from 'next'
import { Geist, Yatra_One } from 'next/font/google'
import type { ReactNode } from 'react'
import { colourOf } from '@brgv/thread'
import { Cursor } from '@brgv/thread/ui/cursor'
import { openGraph, site } from '@/lib/site'
import '@brgv/thread/tokens.css'
import '@brgv/thread/cursor.css'
import './globals.css'

// The two typefaces the first station is set in: thread's display and text faces (its type tokens name them).
const display = Yatra_One({ weight: '400', subsets: ['latin'], variable: '--font-yatra-one' })
const text = Geist({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-geist' })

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
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      {/* brgv's cursor over every page, the whole window its scope. */}
      <Cursor asChild>
        <body>{children}</body>
      </Cursor>
    </html>
  )
}
