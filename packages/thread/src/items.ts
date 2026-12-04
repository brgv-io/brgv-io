import { ICONS, LOGOS } from './assets.ts'
import { colourOf } from './colour.ts'
import { COMPONENTS, type Component } from './components.ts'
import { NO_CONTROLS, controlsFor, type Item } from './item.ts'
import { RULES } from './rules.ts'
import { colourGroups, motion, typography } from './tokens.ts'

const colours: Item[] = Object.entries(colourGroups).flatMap(([group, roles]) =>
  Object.entries(roles).map(([role, c]) => ({
    id: `colour/${role}`,
    name: role,
    kind: 'colour',
    group,
    says: c.source === 'brgv' ? `The brand kit's ${c.brand}.` : 'shadcn\'s dark neutral default: brgv has no value for it yet.',
    data: { role, ...c, colourOf: colourOf(role) },
    controls: NO_CONTROLS,
  })),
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

const LOGO_NAMES: Record<keyof typeof LOGOS | keyof typeof ICONS, string> = {
  'brgv-main.svg': 'Main',
  'brgv-small.svg': 'Small',
  'brgv-poster.svg': 'Poster',
  'brgv-interactive.svg': 'Interactive',
  'brgv-plain-white.svg': 'Plain white',
  'brgv-main-tile.svg': 'Main on tile',
  'brgv-small-tile.svg': 'Small on tile',
  'icon-large.svg': 'Large',
  'icon-small.svg': 'Small',
  'favicon.svg': 'Favicon',
}

const logos: Item[] = [
  ...Object.entries(LOGOS).map(([file, asset]) => ({ file, ...asset, group: 'Logo' })),
  ...Object.entries(ICONS).map(([file, asset]) => ({ file, ...asset, group: 'Icon' })),
].map(({ file, use, url, group }) => ({
  id: `logo/${file.replace(/\.svg$/, '')}`,
  name: LOGO_NAMES[file as keyof typeof LOGO_NAMES],
  kind: 'logo',
  group,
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

/** The rules every component keeps; each item's demo, by its key, sets shadcn's way beside brgv's. */
const rules: Item[] = Object.entries(RULES).map(([key, rule]) => ({
  id: `rule/${key}`,
  name: rule.name,
  kind: 'rule',
  says: rule.says,
  data: { ...rule, demo: key },
  controls: NO_CONTROLS,
}))

export const items: readonly Item[] = [...colours, ...type, ...motions, ...logos, ...components, ...rules]
