import type { Metadata } from 'next'
import { EchoStudy } from '@/components/EchoStudy'

export const metadata: Metadata = {
  title: 'Echo study · swatch',
}

export default function Page() {
  return <EchoStudy />
}
