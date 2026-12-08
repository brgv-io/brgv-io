import type { Metadata } from 'next'
import { Body, Head } from '@/components/Cv'
import './cv.css'

// The CV laid out for A4. scripts/pdf.mjs prints this page; on screen it shows how the pages will look.
export const metadata: Metadata = { title: 'CV · Bhargav Reddy V', robots: { index: false } }

export default function Cv() {
  return (
    <main className="cv">
      <img className="mark" src="/brgv-poster.svg" alt="brgv" width={136} height={90} />
      <Head />
      <Body />
    </main>
  )
}
