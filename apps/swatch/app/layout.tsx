import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, Tenor_Sans, Yatra_One } from 'next/font/google'
import type { ReactNode } from 'react'
import { colourOf } from '@brgv/thread'
import { cn } from '@brgv/thread/lib/utils'
import { Cursor } from '@brgv/thread/ui/cursor'
import { Shell } from '@/components/Shell'
import './globals.css'

const display = Yatra_One({ weight: '400', subsets: ['latin'], variable: '--font-yatra-one' })
const title = Tenor_Sans({ weight: '400', subsets: ['latin'], variable: '--font-tenor-sans' })
const text = Geist({ subsets: ['latin'], variable: '--font-geist' })
const label = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  title: 'swatch',
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: colourOf('background'),
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={cn(display.variable, title.variable, text.variable, label.variable)}>
      {/* brgv's cursor over every page, the whole window its scope; a cursor's own sheet inside draws its part. */}
      <Cursor asChild>
        <body>
          <Shell>{children}</Shell>
        </body>
      </Cursor>
    </html>
  )
}
