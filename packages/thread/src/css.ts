import { colours as all, control, motion, radius, row, typography } from './tokens.ts'

const RADII = { sm: 0.6, md: 0.8, lg: 1, xl: 1.4, '2xl': 1.8, '3xl': 2.2, '4xl': 2.6 }

/** The colours pages may use: every one but the element palette, which is for 3D elements only (W-046). */
const colours = Object.fromEntries(Object.entries(all).filter(([, c]) => c.source !== 'element'))

/** The text of tokens.css: every token as a CSS variable, mapped into Tailwind v4 with `@theme inline`. */
export function css(): string {
  const root = [
    'color-scheme: dark;',
    `--radius: ${radius.value};`,
    ...Object.entries(control).map(([name, v]) => `--control-${name}: ${v};`),
    ...Object.entries(row).map(([name, v]) => `--row-${name}: ${v};`),
    '',
    ...Object.entries(colours).map(([name, c]) => `--${name}: ${c.value};`),
    '',
    ...Object.entries(typography.families).map(([name, family]) => `--font-${name}: ${family};`),
    ...Object.entries(typography.styles).map(([name, s]) => `--type-${name}: ${s.weight} ${s.size}/${s.lineHeight} var(--font-${s.family});`),
    `--label-tracking: ${typography.labelTracking};`,
    '',
    ...Object.entries(motion.time).map(([name, v]) => `--time-${name}: ${v};`),
    ...Object.entries(motion.ease).map(([name, v]) => `--ease-${name}: ${v};`),
    ...Object.entries(motion.distance).map(([name, v]) => `--${name}: ${v};`),
  ]
  const theme = [
    ...Object.keys(colours).map(name => `--color-${name}: var(--${name});`),
    '',
    ...Object.entries(RADII).map(([size, k]) => `--radius-${size}: ${k === 1 ? 'var(--radius)' : `calc(var(--radius) * ${k})`};`),
    '',
    '--font-sans: var(--font-text);',
    '--font-heading: var(--font-text);',
    '--font-mono: var(--font-label);',
    '--font-display: var(--font-display);',
    '--font-title: var(--font-title);',
  ]
  const block = (head: string, lines: string[]) => `${head} {\n${lines.map(l => (l ? `  ${l}` : '')).join('\n')}\n}\n`
  return [
    '/* Made from tokens.ts by `pnpm --filter @brgv/thread build`. Change tokens.ts, not this file. */\n',
    '/* brgv is dark only, so `dark:` styles always apply. */\n@custom-variant dark (&:where(:root, :root *));\n',
    block(':root', root),
    block('@theme inline', theme),
  ].join('\n')
}
