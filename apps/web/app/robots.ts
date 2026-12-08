import type { MetadataRoute } from 'next'
import { site } from '@/lib/site'

// Every crawler is welcome, agents' included: brgv is made for people and agents.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${site.url}/sitemap.xml`,
  }
}
