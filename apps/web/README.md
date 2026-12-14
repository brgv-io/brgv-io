# web

brgv.io, the website.

Role: `app`: it is built with the design system, and agents change it freely. What the roles mean: the root README.

Its home is the world, and how it opens (`components/World.tsx`): one camera move from the loading screen to the
first station. The loading screen types brgv at a terminal. When the world is ready behind it, the terminal fades and
leaves the word where it was typed: the logo, standing in space. The camera pushes in on it, turns down until the home
terrain fills the frame from above, far below, then falls toward it and settles on the first station's shot, where a
card says what the site says of itself (its title and its line, from `lib/site.ts`). The move is the cards package's
saved opening, `OPENINGS.home`, played on `TERRAINS.home`: its numbers are set on swatch's `/cards/opening/home`, not
here. The logo and the card are parts of the page, laid into the world through the camera.

- A key, a press or a scroll during the opening hurries it to its end; nothing is cut.
- Asked for less motion, there is no opening: the loading screen gives way to the first station.
- Where 3D can't run (or with `?3d=off`), the page is the logo as it was before the world: the kit's main look, then a
  new look from a random seed every 1.5 s (`components/Cycle.tsx`; the reasons for its timing are written there).
- Only the first station has anything on it so far, so there is no ride yet: the other stations wait for their pages.

What the site says about itself to search engines, link previews and home screens (its name, its description "Product
engineer. Thinking in systems; building with agents.", the brand kit's link preview and icons, `robots.txt`,
`sitemap.xml` and the web manifest) is set in one place, `lib/site.ts`.

## Shipped worlds

Each world shipped to brgv.io has a page of its own, `/worlds/<world>` (`app/worlds/[world]/page.tsx`), that draws its
newest shipped version: the whole window, seen across its land, with its name and version in a corner. The versions
come from git, never from brgv.io's server (W-011): `lib/shipped.ts` reads `@brgv/world`'s shipped folder when the site
is built and holds each file to the check `brgv check world` holds it to, so a broken one fails the build.
`components/ShippedWorld.tsx` draws it with `@brgv/world/draw` and motifs' library on loom's stage, as the lab and the
still renderer do. Where 3D can't run, a line says so.

The pages are unlisted, for now: nothing links to them, they are not in `sitemap.xml`, and each asks search engines not
to index it or follow it (`noindex, nofollow`). `robots.txt` still lets crawlers in, so they read that. Only shipped
worlds have a page; any other address is not found. Nothing is shipped yet, so there are none.

`pnpm --filter web dev` runs it at http://localhost:3000.
