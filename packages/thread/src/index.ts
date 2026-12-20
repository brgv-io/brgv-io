import type { Level, Sections } from '@brgv/item'

export const name = '@brgv/thread'
export const says = 'The tokens, the components built on them, and the rules that make them brgv’s.'
export const icon = 'swatch-book'
export const levels: readonly Level[] = ['kind', 'group']
export const sections: Sections = {
  colour: {
    says: 'Every colour role, with its value and where the value comes from.',
    groups: {
      Interface: 'The roles the components read.',
      Brand: 'The brand kit’s own colours, by name.',
      '3D world': 'The roles of the 3D world, named by their job.',
      Elements: 'The element palette: the colours only 3D elements may use, named by colour.',
    },
  },
  type: { says: 'The type styles, one for each use, from hero headlines to labels.' },
  motion: { says: 'How long things take, how they ease and how far they travel; the components that apply them are under component, Motion.' },
  component: {
    says: 'The parts pages are built from, each with its demo, its docs and its choices as controls.',
    groups: {
      Actions: 'Things to press.',
      Inputs: 'Things to type in, pick from or switch.',
      Layout: 'Boxes that frame, divide, fold and scroll what is in them.',
      Navigation: 'Ways to move between pages, views and commands.',
      Overlays: 'Layers that open over the page.',
      Feedback: 'What the page says back: notes, progress, waiting, and nothing yet.',
      Data: 'Figures, people and labels, shown as they are.',
      Chat: 'The parts of a conversation with an agent.',
      Motion: 'Components that hand the brand’s motion to anything.',
    },
  },
  rule: { says: 'How the components take the brand: each rule, why it holds, where it does not, and the test that guards it.' },
}
export const docs = () => import('./docs.ts').then(m => m.docs)

export { ELEMENT_COLOURS, TILE_SWATCHES, colourGroups, colours, control, motion, radius, row, tokens, typography, type Colour, type ColourRole, type Source } from './tokens.ts'
export { colourOf, toHex } from './colour.ts'
export { items } from './items.ts'
export { RULES, type DesignRule, type RuleName } from './rules.ts'
export { docsOfData, type DataSource } from './data-docs.ts'
