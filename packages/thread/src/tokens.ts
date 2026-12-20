/** `brgv`: a value from the approved brand kit. `interim`: a neutral stand-in for a role the brand kit has no value
 * for yet; it goes once the kit gives one. `element`: a colour of the element palette, for 3D elements only (W-046). */
export type Source = 'brgv' | 'interim' | 'element'

export interface Colour {
  /** A CSS colour, written as its source writes it. */
  readonly value: string
  readonly source: Source
  /** The approved brand token this value comes from. */
  readonly brand?: string
  /** For an element palette colour: what it usually paints. A hint for whoever builds an element, not a rule. */
  readonly usually?: string
}

const brgv = (value: string, brand: string): Colour => ({ value, source: 'brgv', brand })
const interim = (value: string): Colour => ({ value, source: 'interim' })
const element = (value: string, usually: string): Colour => ({ value, source: 'element', usually })

const ground = brgv('#000000', 'ground')
const raised = brgv('#141414', 'raised')
const text = brgv('#ffffff', 'text')
const border = interim('oklch(1 0 0 / 10%)')
// Blue is the one colour of state: focus is a blue edge, and what is chosen is filled with blue.
const ring = brgv('#3d70ff', 'blue')
const quiet = interim('oklch(0.269 0 0)')

/** The interface roles: what the components read, as surfaces, words on them, lines and state. */
const interfaceRoles = {
  background: ground,
  foreground: text,
  card: raised,
  'card-foreground': text,
  popover: raised,
  'popover-foreground': text,
  primary: interim('oklch(0.922 0 0)'),
  'primary-foreground': interim('oklch(0.205 0 0)'),
  secondary: quiet,
  'secondary-foreground': text,
  muted: quiet,
  'muted-foreground': brgv('#c4c4c4', 'text-muted'),
  accent: quiet,
  'accent-foreground': text,
  destructive: brgv('#ff3b1f', 'red'),
  border,
  input: interim('oklch(1 0 0 / 15%)'),
  ring,
  'chart-1': brgv('#3d70ff', 'blue'),
  'chart-2': brgv('#ff3b1f', 'red'),
  'chart-3': brgv('#4df590', 'green'),
  'chart-4': brgv('#dea2fd', 'violet'),
  'chart-5': brgv('#757575', 'line'),
  sidebar: raised,
  'sidebar-foreground': text,
  'sidebar-primary': brgv('#3d70ff', 'blue'),
  'sidebar-primary-foreground': brgv('#000000', 'on-bright'),
  'sidebar-accent': quiet,
  'sidebar-accent-foreground': text,
  'sidebar-border': border,
  'sidebar-ring': ring,
} as const satisfies Record<string, Colour>

/** The brand's own colours, by name. */
const brandColours = {
  blue: brgv('#3d70ff', 'blue'),
  red: brgv('#ff3b1f', 'red'),
  green: brgv('#4df590', 'green'),
  violet: brgv('#dea2fd', 'violet'),
  overlap: brgv('#ffffff', 'overlap'),
  line: brgv('#757575', 'line'),
  'text-blue': brgv('#8fb0ff', 'text-blue'),
  'text-red': brgv('#ff7a63', 'text-red'),
  'on-bright': brgv('#000000', 'on-bright'),
  selected: brgv('#3d70ff', 'blue'),
  'selected-foreground': brgv('#000000', 'on-bright'),
} as const satisfies Record<string, Colour>

/** The swatches a tile may be: the only colour choice a tile has. Its border, finish and contrast follow from the
 * swatch by loom's look rules (`lookOf`). Grays are left out: black is the tile's neutral. */
const tileSwatches = {
  'tile-black': brgv('#000000', 'ground'),
  'tile-white': brgv('#ffffff', 'overlap'),
  'tile-blue': brgv('#3d70ff', 'blue'),
  'tile-red': brgv('#ff3b1f', 'red'),
  'tile-green': brgv('#4df590', 'green'),
  'tile-violet': brgv('#dea2fd', 'violet'),
} as const satisfies Record<string, Colour>

/** The element palette (W-045, W-046): the colours a 3D element's parts may be given, measured from the inspirations
 * of the grainy storybook look. For elements only: the brand's own colours stay as they are, and the interface never
 * uses these. Named by colour, one colour each: an element's family makes its shade and light from it. */
const elementPalette = {
  'element-olive': element('#749237', 'leaves, bushes, hedges'),
  'element-light-green': element('#98b960', 'grass, hills, moss'),
  'element-brown': element('#8f613d', 'trunks, wood, soil'),
  'element-sand': element('#ccb66c', 'paths, sand, straw'),
  'element-cream': element('#d0cab4', 'walls, paper, clouds'),
  'element-grey': element('#98969c', 'stone, rock, metal'),
  'element-teal': element('#5fa3b8', 'water, glass'),
  'element-sky-blue': element('#76b8d2', 'sky, ice'),
  'element-orange': element('#e48d07', 'roofs, fruit, lamps'),
  'element-pink': element('#e2a0a7', 'blossom, flowers'),
} as const satisfies Record<string, Colour>

/** The roles of the 3D world, named by their job, then the tile's swatches. */
const world = {
  'world-ground': ground,
  ...tileSwatches,
} as const satisfies Record<string, Colour>

/** The swatches a tile may be, by role name. */
export const TILE_SWATCHES = Object.keys(tileSwatches) as readonly (keyof typeof tileSwatches)[]

/** The element palette's colours, by role name: what an element may offer as a colour pick. */
export const ELEMENT_COLOURS = Object.keys(elementPalette) as readonly (keyof typeof elementPalette)[]

/** Every colour, dark only: the interface roles, then the brand's own, then the roles of the 3D world, then the element
 * palette. */
export const colours = { ...interfaceRoles, ...brandColours, ...world, ...elementPalette }

/** The colours in their four groups, by heading. */
export const colourGroups = { Interface: interfaceRoles, Brand: brandColours, '3D world': world, Elements: elementPalette } as const

export type ColourRole = keyof typeof colours

/** The one size of the things people press: brgv's own, chosen on the button's page. The radius is half the height,
 * so the ends are round. */
export const control = { height: '40px', padding: '16px', radius: '20px' } as const

/** The rows of menus, lists and the calendar: pressed like controls but stacked, so shorter, still with round ends. */
export const row = { height: '32px', padding: '12px', radius: '16px' } as const

/** The base of the corner scale (`--radius-sm` to `--radius-4xl`), set to the control's radius so boxes and the controls inside them share one
 * rhythm: menus (lg) hold rows (md) concentrically, cards and dialogs (xl) are rounder than the buttons they hold. */
export const radius = { value: control.radius, source: 'brgv' } as const satisfies { value: string; source: Source }

export const typography = {
  families: {
    display: "'Yatra One', sans-serif",
    title: "'Tenor Sans', sans-serif",
    text: "'Geist', sans-serif",
    label: "'Geist Mono', monospace",
  },
  styles: {
    hero: { weight: 400, size: '48px', lineHeight: '60px', family: 'display' },
    display: { weight: 400, size: '36px', lineHeight: '48px', family: 'display' },
    title: { weight: 400, size: '30px', lineHeight: '40px', family: 'title' },
    heading: { weight: 600, size: '20px', lineHeight: '28px', family: 'text' },
    body: { weight: 400, size: '16px', lineHeight: '24px', family: 'text' },
    caption: { weight: 400, size: '12px', lineHeight: '16px', family: 'text' },
    label: { weight: 500, size: '12px', lineHeight: '16px', family: 'label' },
    mono: { weight: 400, size: '12px', lineHeight: '16px', family: 'label' },
  },
  /** Labels are set in capitals with this tracking. */
  labelTracking: '0.08em',
} as const

export const motion = {
  time: { quick: '160ms', arrive: '420ms', draw: '560ms', settle: '900ms', stagger: '160ms', chase: '70ms' },
  ease: { out: 'cubic-bezier(.22, 1, .36, 1)', 'in-out': 'cubic-bezier(.65, 0, .35, 1)' },
  /** Things arrive from `travel` away; the outlines behind a stacked card sit `echo-step` apart. */
  distance: { travel: '24px', 'echo-step': '5px' },
} as const

export const tokens = { colours, radius, control, row, typography, motion } as const
