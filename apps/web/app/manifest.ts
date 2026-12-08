import type { MetadataRoute } from 'next'
import { colourOf } from '@brgv/thread'
import { site } from '@/lib/site'

// What a phone uses when brgv.io is added to its home screen: the name, the b as the icon, and pure black around it.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: site.name,
    description: site.description,
    start_url: '/',
    display: 'standalone',
    background_color: colourOf('background'),
    theme_color: colourOf('background'),
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
