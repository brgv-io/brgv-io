/** `brgv`: a value from the approved brand kit. `interim`: a neutral stand-in for a role the brand kit has no value
 * for yet; it goes once the kit gives one. */
export type Source = 'brgv' | 'interim'

export interface Colour {
  /** A CSS colour, written as its source writes it. */
  readonly value: string
  readonly source: Source
  /** The approved brand token this value comes from. */
  readonly brand?: string
}

const brgv = (value: string, brand: string): Colour => ({ value, source: 'brgv', brand })
const interim = (value: string): Colour => ({ value, source: 'interim' })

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

/** The roles of the 3D world, named by their job, then the tile's swatches. */
const world = {
  'world-ground': ground,
  ...tileSwatches,
} as const satisfies Record<string, Colour>

/** The swatches a tile may be, by role name. */
export const TILE_SWATCHES = Object.keys(tileSwatches) as readonly (keyof typeof tileSwatches)[]

/** Every colour, dark only: the interface roles, then the brand's own, then the roles of the 3D world. */
export const colours = { ...interfaceRoles, ...brandColours, ...world }

/** The colours in their three groups, by heading. */
export const colourGroups = { Interface: interfaceRoles, Brand: brandColours, '3D world': world } as const

export type ColourRole = keyof typeof colours

/** One colour of a gradient, by its role, and where along the gradient it sits, in percent. */
export interface GradientStop {
  readonly colour: ColourRole
  readonly at: number
}

/** How a gradient passes from one colour to the next, as the logo does: `plain` goes straight, so red to green passes
 * through olive; `bright` goes round the colour wheel and keeps the colours between vivid, so it passes through yellow. */
export const GRADIENT_MIXES = ['plain', 'bright'] as const

/** The shape the colours run in: `linear` along a line, `radial` out from the middle, `conic` round the middle like a
 * wheel, `mesh` as soft lights, one a colour, standing round the middle on the ground. */
export const GRADIENT_SHAPES = ['linear', 'radial', 'conic', 'mesh'] as const

export interface Gradient {
  readonly stops: readonly GradientStop[]
  readonly shape: (typeof GRADIENT_SHAPES)[number]
  /** As CSS counts it, in degrees. Linear: the way it runs, 0 upward, 90 left to right. Conic: where the wheel starts.
   * Mesh: how far its lights are turned round the middle. Radial has no use for it. */
  readonly angle: number
  readonly mix: (typeof GRADIENT_MIXES)[number]
  /** How many flat bands the colours are cut into, as the logo's echoes step from layer to layer. 0 runs smooth. */
  readonly bands: number
  /** One line on what it is. */
  readonly says: string
}

/** The way the logo's gradient runs: 14.5° above left to right. */
export const LOGO_ANGLE = 75.5
type Made = Partial<Omit<Gradient, 'stops' | 'says'>>
const made = (stops: readonly GradientStop[], says: string, more: Made = {}): Gradient => ({ stops, shape: 'linear', angle: LOGO_ANGLE, mix: 'plain', bands: 0, ...more, says })
const pair = (from: ColourRole, to: ColourRole, says: string): Gradient => made([{ colour: from, at: 0 }, { colour: to, at: 100 }], says)

/** The logo's four colours in its order, each where the logo has it. */
const FOUR = [{ colour: 'blue', at: 0 }, { colour: 'red', at: 35.9 }, { colour: 'green', at: 69.2 }, { colour: 'violet', at: 100 }] as const satisfies readonly GradientStop[]
/** The four a quarter apart and back to the first, so a wheel of them closes. */
const ROUND = [{ colour: 'blue', at: 0 }, { colour: 'red', at: 25 }, { colour: 'green', at: 50 }, { colour: 'violet', at: 75 }, { colour: 'blue', at: 100 }] as const satisfies readonly GradientStop[]

/** The logo's own: its four colours in its order, each where the logo has it, at the logo's angle. */
const logoGradients = {
  logo: made(FOUR, 'The logo’s gradient as its files draw it: blue, red, green, violet.'),
  'logo-bright': made(FOUR, 'The logo’s gradient with its Bright blending: the colours between stay vivid.', { mix: 'bright' }),
} as const satisfies Record<string, Gradient>

/** Two colours that are neighbours in the logo, in its order; the last closes the round, violet back to blue. */
const pairGradients = {
  'blue-red': pair('blue', 'red', 'The logo’s first two colours.'),
  'red-green': pair('red', 'green', 'The logo’s second and third colours.'),
  'green-violet': pair('green', 'violet', 'The logo’s third and fourth colours.'),
  'violet-blue': pair('violet', 'blue', 'The logo’s last colour back to its first.'),
} as const satisfies Record<string, Gradient>

/** One colour rising to the white the logo’s colours make where they overlap: light, a glow, a crest. */
const lightGradients = {
  'blue-light': pair('blue', 'overlap', 'Blue rising to white.'),
  'red-light': pair('red', 'overlap', 'Red rising to white.'),
  'green-light': pair('green', 'overlap', 'Green rising to white.'),
  'violet-light': pair('violet', 'overlap', 'Violet rising to white.'),
} as const satisfies Record<string, Gradient>

/** One colour coming out of the ground the logo stands on: depth, a shadow, a far edge. */
const deepGradients = {
  'blue-deep': pair('background', 'blue', 'Blue coming out of the ground.'),
  'red-deep': pair('background', 'red', 'Red coming out of the ground.'),
  'green-deep': pair('background', 'green', 'Green coming out of the ground.'),
  'violet-deep': pair('background', 'violet', 'Violet coming out of the ground.'),
} as const satisfies Record<string, Gradient>

/** The logo's colours in other shapes than a smooth line. */
const shapeGradients = {
  wheel: made(ROUND, 'The four colours round a wheel, closing where they began.', { shape: 'conic', angle: 0, mix: 'bright' }),
  glow: made([{ colour: 'overlap', at: 0 }, { colour: 'blue', at: 28 }, { colour: 'background', at: 72 }], 'A light: white at its heart, blue round it, gone into the ground.', { shape: 'radial' }),
  crest: made([{ colour: 'background', at: 18 }, { colour: 'blue', at: 44 }, { colour: 'overlap', at: 52 }, { colour: 'blue', at: 58 }, { colour: 'background', at: 86 }], 'A lit crest in the dark, as on the sand: the ground, blue, white at the crest, and back.', { angle: 0 }),
  mesh: made(FOUR, 'The four colours as soft lights standing round the middle, on the ground.', { shape: 'mesh', angle: 0 }),
  echoes: made(FOUR, 'The logo’s gradient in flat steps, as its echoes step from layer to layer.', { mix: 'bright', bands: 12 }),
} as const satisfies Record<string, Gradient>

/** Every gradient, each made only of the design system's colours: the logo's own, its pairs, each colour toward light
 * and out of the dark, then the logo's colours in other shapes. */
export const gradients = { ...logoGradients, ...pairGradients, ...lightGradients, ...deepGradients, ...shapeGradients }

/** The gradients in their groups, by heading. */
export const gradientGroups = { Logo: logoGradients, Pairs: pairGradients, Light: lightGradients, Deep: deepGradients, Shapes: shapeGradients } as const

export type GradientName = keyof typeof gradients

/** How far from the middle a mesh's lights stand, and how far each reaches before it is gone, in percent of the box. */
const MESH = { away: 32, reach: 62 } as const

const role = (colour: ColourRole) => `var(--${colour})`
const round = (n: number) => String(Math.round(n * 100) / 100)

/** The colour a gradient has at `at` percent, as CSS: a role, or two roles mixed the gradient's way. */
function colourAt(gradient: Gradient, at: number): string {
  const stops = gradient.stops
  const next = stops.findIndex(stop => stop.at >= at)
  if (next === 0) return role(stops[0]!.colour)
  if (next < 0) return role(stops[stops.length - 1]!.colour)
  const [from, to] = [stops[next - 1]!, stops[next]!]
  const share = (at - from.at) / Math.max(to.at - from.at, 1e-6)
  return `color-mix(in ${gradient.mix === 'bright' ? 'oklch' : 'srgb'}, ${role(to.colour)} ${round(share * 100)}%, ${role(from.colour)})`
}

/** The stops as CSS: as they are, or cut into flat bands, each the colour at its middle. */
function stopsCss(gradient: Gradient): string {
  const bands = Math.round(gradient.bands)
  if (bands < 2) return gradient.stops.map(stop => `${role(stop.colour)} ${stop.at}%`).join(', ')
  const [first, last] = [gradient.stops[0]!.at, gradient.stops[gradient.stops.length - 1]!.at]
  const edge = (i: number) => first + ((last - first) * i) / bands
  return Array.from({ length: bands }, (_, i) => `${colourAt(gradient, edge(i + 0.5))} ${round(edge(i))}% ${round(edge(i + 1))}%`).join(', ')
}

/** A gradient as a CSS image: one layer, or several with the first on top. Its colours are the roles' variables, so
 * it follows them. */
export function gradientCss(gradient: Gradient): string {
  const space = gradient.mix === 'bright' ? ' in oklch' : ''
  const base = (): string[] => {
    switch (gradient.shape) {
      case 'linear': return [`linear-gradient(${gradient.angle}deg${space}, ${stopsCss(gradient)})`]
      case 'radial': return [`radial-gradient(circle at 50% 50%${space}, ${stopsCss(gradient)})`]
      case 'conic': return [`conic-gradient(from ${gradient.angle}deg at 50% 50%${space}, ${stopsCss(gradient)})`]
      case 'mesh': return gradient.stops.map((stop, i) => {
        const turn = ((gradient.angle - 90 + (360 * i) / gradient.stops.length) * Math.PI) / 180
        return `radial-gradient(circle at ${round(50 + MESH.away * Math.cos(turn))}% ${round(50 + MESH.away * Math.sin(turn))}%, ${role(stop.colour)} 0%, transparent ${MESH.reach}%)`
      })
    }
  }
  return base().join(', ')
}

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
  time: { quick: '160ms', arrive: '420ms', draw: '560ms', settle: '900ms', stagger: '160ms' },
  ease: { out: 'cubic-bezier(.22, 1, .36, 1)', 'in-out': 'cubic-bezier(.65, 0, .35, 1)' },
  /** Things arrive from `travel` down and right; echoes sit `echo-step` apart at rest. */
  distance: { travel: '24px', 'echo-step': '7px' },
} as const

export const tokens = { colours, gradients, radius, control, row, typography, motion } as const
