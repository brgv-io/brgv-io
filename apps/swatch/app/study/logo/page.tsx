import type { Metadata } from 'next'
import { LogoStudy } from '@/components/LogoStudy'

export const metadata: Metadata = {
  title: 'Logo study · swatch',
}

export default function Page() {
  return <LogoStudy />
}
