/** The kit's logo files in `assets/`, drawn by the engine from the brand kit's settings (`src/kit.ts`, written with
 * `pnpm --filter @brgv/logo files`), imported as `@brgv/logo/assets/<file>`, with where each one is used and its
 * address once bundled. Always on pure black. Each `new URL` names its file outright so bundlers can find it. The icon,
 * the b alone, is thread's (`ICONS`). */
export const FILES = {
  'brgv-main.svg': { use: '300 px wide or more', url: new URL('../assets/brgv-main.svg', import.meta.url).href },
  'brgv-small.svg': { use: '56 to 300 px wide: headers, avatars. Under 56 px, use the icon', url: new URL('../assets/brgv-small.svg', import.meta.url).href },
  'brgv-poster.svg': { use: 'The few places that should shout', url: new URL('../assets/brgv-poster.svg', import.meta.url).href },
  'brgv-interactive.svg': { use: 'The website. The echoes show only while the logo is grabbed', url: new URL('../assets/brgv-interactive.svg', import.meta.url).href },
  'brgv-plain-white.svg': { use: 'One colour, no effects: print, engraving, a dark photo. 150 px wide or more', url: new URL('../assets/brgv-plain-white.svg', import.meta.url).href },
  'brgv-main-tile.svg': { use: 'The main logo on its own black tile, for a light page that is not ours', url: new URL('../assets/brgv-main-tile.svg', import.meta.url).href },
  'brgv-small-tile.svg': { use: 'The small logo on its own black tile, for a light page that is not ours', url: new URL('../assets/brgv-small-tile.svg', import.meta.url).href },
} as const;
