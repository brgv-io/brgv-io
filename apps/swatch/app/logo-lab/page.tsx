import type { Metadata } from 'next'
import { LogoLab } from '@/components/logo-lab/LogoLab'

export const metadata: Metadata = {
  title: 'Logo lab · swatch',
}

export default function Page() {
  return <LogoLab />
}
