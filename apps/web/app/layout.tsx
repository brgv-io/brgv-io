import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { colourOf } from '@brgv/thread'
import './globals.css'

export const metadata: Metadata = {
  title: 'brgv',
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
