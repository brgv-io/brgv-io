/** The icon files in `assets/`, imported as `@brgv/thread/assets/<file>`, copied from the brand kit, with where each
 * one is used and its address once bundled. Always on pure black. Each `new URL` names its file outright so bundlers can
 * find it. The logo files are @brgv/logo's (`FILES`). */
/** The icon: the b alone. */
export const ICONS = {
  'icon-large.svg': { use: '128 px and up: app icon, profile picture', url: new URL('../assets/icon-large.svg', import.meta.url).href },
  'icon-small.svg': { use: 'Under 128 px', url: new URL('../assets/icon-small.svg', import.meta.url).href },
  'favicon.svg': { use: 'The browser tab; the same drawing as icon-small.svg', url: new URL('../assets/favicon.svg', import.meta.url).href },
} as const
