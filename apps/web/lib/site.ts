// What the site says about itself to search engines, link previews and home screens, in one place. The layout, the
// home page, robots.txt, sitemap.xml and the web manifest all read from here.
//
// The description is the title brgv.io keeps, then the line under the CV's headline (apps/me/content/cv.ts), with its
// semicolon; nothing more (Bhargav, 2026-12-08). The name is in lowercase. No line names the person behind brgv (page 3,
// "The name"), so there is no author tag.
//
// The link preview (app/opengraph-image.png and app/twitter-image.png) is the brand kit's link-preview-1200x630.png
// redrawn with that line, by scripts/link-preview.cjs. The icons are copied from the kit (brand-kit/icon/: favicon.ico,
// apple-touch-icon.png as app/apple-icon.png, icon-192.png and icon-512.png in public/); app/icon.svg is its favicon.svg.
import type { Metadata } from 'next'

export const site = {
  name: 'brgv',
  url: 'https://brgv.io',
  description:
    'Product engineer. Thinking in systems; building with agents.',
} as const

/** The Open Graph fields every page shares. A page that sets its own `openGraph` replaces the layout's whole object
 * (Next.js merges metadata one level deep), so it spreads this in first. The image comes from app/opengraph-image.png
 * and needs no field here. */
export const openGraph = {
  type: 'website',
  siteName: site.name,
  title: site.name,
  description: site.description,
} satisfies Metadata['openGraph']
