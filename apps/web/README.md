# web

brgv.io, the website.

Role: `app`: it is built with the design system, and agents change it freely. What the roles mean: the root README.

For now its home is only the logo: it starts as the kit's main look, then every 1.5 s draws a new look from a random
seed, blends to it over 600 ms as Surprise me does, and rests on it, still (`components/Cycle.tsx`, with
`<Logo blend>`; the reasons for the timing are written there). Where a blend runs slow, as blurred looks do in Safari,
it stops choosing blurred looks. It holds still while the tab is hidden and for anyone whose system asks for less
motion.

What the site says about itself to search engines, link previews and home screens (its name, its description "Product
engineer. Thinking in systems; building with agents.", the brand kit's link preview and icons, `robots.txt`,
`sitemap.xml` and the web manifest) is set in one place, `lib/site.ts`.

`pnpm --filter web dev` runs it at http://localhost:3000.
