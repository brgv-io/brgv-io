import { ICONS } from './assets.ts'
import { colourOf } from './colour.ts'
import { COMPONENTS, type Component } from './components.ts'
import { NO_CONTROLS, controlsFor, z, type Item } from '@brgv/item'
import { RULES } from './rules.ts'
import { GRADIENT_MIXES, GRADIENT_SHAPES, colourGroups, gradientGroups, motion, typography, type Gradient } from './tokens.ts'

const colours: Item[] = Object.entries(colourGroups).flatMap(([group, roles]) =>
  Object.entries(roles).map(([role, c]) => ({
    id: `colour/${role}`,
    name: role,
    kind: 'colour',
    group,
    says: c.source === 'brgv' ? `The brand kit's ${c.brand}.` : 'Interim: the brand kit has no value for it yet.',
    data: { role, ...c, colourOf: colourOf(role) },
    controls: NO_CONTROLS,
  })),
)

const gradientItems: Item[] = Object.entries(gradientGroups).flatMap(([group, named]) =>
  Object.entries(named as Record<string, Gradient>).map(([name, gradient]) => {
    const data = { name, variable: `--gradient-${name}`, ...gradient }
    return {
      id: `gradient/${name}`,
      name,
      kind: 'gradient',
      group,
      says: gradient.says,
      data,
      controls: controlsFor(data, {
        shape: z.enum(GRADIENT_SHAPES).meta({ title: 'Shape', description: 'Along a line, out from the middle, round the middle like a wheel, or as soft lights round the middle.' }),
        angle: z.number().min(0).max(360).multipleOf(0.5).meta({ title: 'Angle (°)', description: 'The way a line runs: 0 is upward, 90 is left to right, and the logo’s is 75.5. On a wheel it is where the colours start, and it turns the lights of a mesh.' }),
        mix: z.enum(GRADIENT_MIXES).meta({ title: 'Blending', description: 'Plain goes straight from one colour to the next. Bright keeps the colours between vivid, so red to green passes through yellow instead of olive.' }),
        bands: z.number().min(0).max(32).multipleOf(1).meta({ title: 'Bands', description: 'How many flat steps the colours are cut into, as the logo’s echoes step. 0 runs smooth.' }),
      }),
    }
  }),
)

const familyName = (family: keyof typeof typography.families) => typography.families[family].split(',')[0].replaceAll("'", '')

const type: Item[] = Object.entries(typography.styles).map(([style, s]) => ({
  id: `type/${style}`,
  name: style,
  kind: 'type',
  says: `${s.weight} ${s.size}/${s.lineHeight} in ${familyName(s.family)}${style === 'label' ? ', in capitals' : ''}.`,
  data: {
    ...s,
    font: `var(--type-${style})`,
    ...(style === 'label' && { capitals: true, tracking: typography.labelTracking }),
  },
  controls: NO_CONTROLS,
}))

/** Each set of motion tokens, shown by the arrive movement with that one property changed. */
const motions: Item[] = [
  { id: 'motion/times', name: 'Times', varies: 'time', tokens: motion.time, says: 'How long things take: hover and press, arriving, drawing, settling, and the gap between letters.' },
  { id: 'motion/easings', name: 'Easings', varies: 'ease', tokens: motion.ease, says: 'How things move: easing out to arrive, in and out for echoes merging. Nothing bounces or overshoots.' },
  { id: 'motion/travel', name: 'Travel', varies: 'distance', tokens: motion.distance, says: 'How far: things arrive from this far down and right; echoes sit this far apart at rest.' },
].map(({ varies, tokens, ...item }) => ({ ...item, kind: 'motion', data: { varies, tokens }, controls: NO_CONTROLS }))

const ICON_NAMES: Record<keyof typeof ICONS, string> = {
  'icon-large.svg': 'Large',
  'icon-small.svg': 'Small',
  'favicon.svg': 'Favicon',
}

/** One per icon file; the logo files are @brgv/logo's. */
const icons: Item[] = Object.entries(ICONS).map(([file, { use, url }]) => ({
  id: `icon/${file.replace(/^icon-/, '').replace(/\.svg$/, '')}`,
  name: ICON_NAMES[file as keyof typeof ICONS],
  kind: 'icon',
  says: `${use}.`,
  data: { file, url },
  controls: NO_CONTROLS,
}))

/** One per file in `ui/`; its demo is given the data's choices. */
const components: Item[] = Object.entries<Component>(COMPONENTS).map(([file, { name, group, says, choices = {} }]) => {
  const pairs = Object.entries(choices)
  const data = { component: file, ...Object.fromEntries(pairs.map(([key, choice]) => [key, choice.value])) }
  return {
    id: `component/${file}`,
    name,
    kind: 'component',
    group,
    says,
    data,
    controls: controlsFor(data, Object.fromEntries(pairs.map(([key, choice]) => [key, choice.control]))),
  }
})

/** The rules every component keeps; each item's demo, by its key, sets the way before the rule beside brgv's. */
const rules: Item[] = Object.entries(RULES).map(([key, rule]) => ({
  id: `rule/${key}`,
  name: rule.name,
  kind: 'rule',
  says: rule.says,
  data: { ...rule, demo: key },
  controls: NO_CONTROLS,
}))

export const items: readonly Item[] = [...colours, ...gradientItems, ...type, ...motions, ...icons, ...components, ...rules]
