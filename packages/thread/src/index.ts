import type { Level } from '@brgv/item'

export const name = '@brgv/thread'
export const says = 'Brand basics: colours, typefaces, motion and the icon, from the approved brand kit.'
export const icon = 'swatch-book'
export const levels: readonly Level[] = ['kind', 'group']
export const docs = () => import('./docs.ts').then(m => m.docs)

export { GRADIENT_MIXES, GRADIENT_SHAPES, LOGO_ANGLE, TILE_SWATCHES, colourGroups, colours, control, gradientCss, gradientGroups, gradients, motion, radius, row, tokens, typography, type Colour, type ColourRole, type Gradient, type GradientName, type GradientStop, type Source } from './tokens.ts'
export { colourOf, toHex } from './colour.ts'
export { ICONS } from './assets.ts'
export { items } from './items.ts'
export { RULES, type DesignRule, type RuleName } from './rules.ts'
export { docsOfData, type DataSource } from './data-docs.ts'
