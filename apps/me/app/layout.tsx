import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, Tenor_Sans, Yatra_One } from 'next/font/google'
import type { ReactNode } from 'react'
import { colourOf } from '@brgv/thread'
import { Cursor } from '@brgv/thread/ui/cursor'
import { person } from '@/content/cv'
import '@brgv/thread/tokens.css'
import '@brgv/thread/cursor.css'
import './globals.css'

const display = Yatra_One({ weight: '400', subsets: ['latin'], variable: '--font-yatra-one' })
const title = Tenor_Sans({ weight: '400', subsets: ['latin'], variable: '--font-tenor-sans' })
const text = Geist({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-geist' })
const label = Geist_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  metadataBase: new URL('https://me.brgv.io'),
  title: person.name,
  description: `${person.role} ${person.frame} ${person.second}`,
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: colourOf('background'),
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={[display.variable, title.variable, text.variable, label.variable].join(' ')}>
      {/* brgv's cursor over every page, the whole window its scope. */}
      <Cursor asChild>
        <body>{children}</body>
      </Cursor>
    </html>
  )
}
