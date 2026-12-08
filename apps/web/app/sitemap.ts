import type { MetadataRoute } from 'next'
import { site } from '@/lib/site'

// The site's pages. Only the home for now; add each new page here.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${site.url}/` }]
}
