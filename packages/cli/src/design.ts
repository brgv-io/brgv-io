/* D-056's design-system rules: app code and thread's demos are built with thread, its tokens and nothing in their
   place. Each rule reads the code, not its types, so it catches the usual ways, not every way; a reviewer catches the
   rest. What they hold code to (the elements thread has components for, the libraries thread is built on, the colour,
   motion, type and radius tokens) is read from thread each time, never kept here. Every failure is one sentence that
   says what to use instead, so it works as a repair instruction. */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type { Docs } from '@brgv/item'
import { Node, Project, SyntaxKind, ts, type JsxAttribute, type JsxOpeningElement, type JsxSelfClosingElement, type ObjectLiteralExpression, type SourceFile } from 'ts-morph'

/** The rules, each with what it holds, in the order a failure lists them. */
export const RULES = {
  components: 'A thread component where thread has one, not the plain element it stands for.',
  imports: 'UI comes from thread and icons from lucide-react: no other UI kit or icon set, and not the libraries thread is built on.',
  colour: "Colours come from thread's colour tokens: no hex, no colour function such as rgb() or oklch(), no named colour, no Tailwind palette class.",
  arbitrary: "Tailwind values come from a scale: no arbitrary […] colour, spacing, size, type, radius or motion value. Spacing's scale is Tailwind's 4px steps, which brgv counts as its own.",
  style: 'Inline style sets no colour, spacing, type or radius: those reach an element through classes that read the tokens.',
  motion: "Durations and easings come from thread's motion tokens, not written out.",
} as const
export type Rule = keyof typeof RULES

/** A thread component, by the name code uses it under and the file it is imported from. */
export interface Stand {
  readonly name: string
  readonly file: string
}
export const importOf = (stand: Stand) => `@brgv/thread/ui/${stand.file}`
const use = (stand: Stand) => `\`<${stand.name}>\` from \`${importOf(stand)}\``

interface Swatch {
  readonly role: string
  readonly value: string
  readonly hex: string
  readonly brand?: string
  readonly group: string
}

/** What the rules hold code to, read from thread. */
export interface System {
  /** Each plain element thread has a component for, and the components that stand for it. */
  readonly elements: ReadonlyMap<string, readonly Stand[]>
  /** Each `<input>` type thread has its own component for, such as checkbox. */
  readonly inputs: ReadonlyMap<string, Stand>
  /** Every part thread exports, by name, as the component it belongs to. */
  readonly parts: ReadonlyMap<string, Stand>
  /** What thread's parts are built on, from their docs: by library, each primitive and the components built on it,
   * such as radix-ui's Dialog, which thread's Dialog and Sheet are built on. */
  readonly builtOn: ReadonlyMap<string, ReadonlyMap<string, readonly Stand[]>>
  readonly colours: readonly Swatch[]
  readonly times: readonly { readonly name: string; readonly ms: number }[]
  readonly eases: readonly { readonly name: string; readonly value: string }[]
  readonly types: readonly { readonly name: string; readonly px: number; readonly lineHeight: string }[]
  readonly radii: readonly { readonly name: string; readonly px: number }[]
  /** thread's own reading of a colour as hex, for values such as oklch(). */
  readonly toHex?: (value: string) => string
}

/** What a System is made from: thread's components, its docs, its tokens. */
export interface SystemSource {
  readonly components: Readonly<Record<string, { readonly name: string }>>
  readonly docs: Readonly<Record<string, Docs>>
  readonly colourGroups: Readonly<Record<string, Readonly<Record<string, { readonly value: string; readonly brand?: string }>>>>
  readonly toHex: (value: string) => string
  readonly motion: { readonly time: Readonly<Record<string, string>>; readonly ease: Readonly<Record<string, string>> }
  readonly styles: Readonly<Record<string, { readonly size: string; readonly lineHeight: string }>>
  /** thread's tokens.css, for the radius scale it maps into Tailwind. */
  readonly tokensCss: string
  readonly radius: string
}

/** The one icon set brgv uses (Bhargav's call, D-056). thread draws its icons with it too. */
const ICONS = 'lucide-react'
/** Other icon sets, refused in favour of lucide-react. A name ending in / is a scope. Kept here because they are other
 * libraries, not part of the design system. */
const OTHER_ICON_SETS = ['react-icons', '@heroicons/', '@tabler/icons', '@tabler/icons-react', '@phosphor-icons/', 'phosphor-react', '@radix-ui/react-icons', '@fortawesome/', '@mui/icons-material', 'react-feather', 'feather-icons', '@iconify/', 'iconoir-react', '@remixicon/', '@hugeicons/', 'lucide', 'lucide-preact', '@primer/octicons-react', 'react-bootstrap-icons', '@ant-design/icons', 'ionicons', '@expo/vector-icons']
/** Other UI kits, refused in favour of thread. */
const OTHER_KITS = ['@mui/', '@material-ui/', '@headlessui/', '@chakra-ui/', '@mantine/', 'antd', '@ant-design/', 'react-aria', 'react-aria-components', '@react-aria/', '@react-spectrum/', '@adobe/react-spectrum', '@radix-ui/', '@ark-ui/', 'react-bootstrap', '@nextui-org/', '@heroui/', 'primereact', 'semantic-ui-react', '@fluentui/', '@blueprintjs/', 'flowbite-react', '@base-ui-components/', '@park-ui/', 'reakit', '@reach/', 'evergreen-ui', 'grommet', 'rsuite', '@arco-design/']

/** The package a module specifier names: `@scope/name` or `name`. */
export const packageOf = (specifier: string) => (specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]!)
const listed = (list: readonly string[], specifier: string) => list.some(entry => (entry.endsWith('/') ? specifier.startsWith(entry) : packageOf(specifier) === entry || specifier === entry))

let htmlTags: ReadonlySet<string> | undefined
/** Every HTML element's tag name, from the DOM's own types (lib.dom.d.ts, as ts-morph carries it). */
export function htmlElements(): ReadonlySet<string> {
  if (htmlTags) return htmlTags
  const here = createRequire(import.meta.url)
  const common = createRequire(here.resolve('ts-morph'))('@ts-morph/common') as { getLibFiles: () => { fileName: string; text: string }[] }
  const dom = common.getLibFiles().find(f => f.fileName === 'lib.dom.d.ts')!.text
  const block = dom.slice(dom.indexOf('interface HTMLElementTagNameMap {'))
  htmlTags = new Set([...block.slice(0, block.indexOf('\n}')).matchAll(/"([a-z0-9]+)": HTML/g)].map(m => m[1]!))
  return htmlTags
}

const pascal = (name: string) => name.split(/\s+/).map(word => word[0]!.toUpperCase() + word.slice(1)).join('')
/** The plain element a part draws, from its docs: `<button>` is button. */
const plainOf = (renders: string | undefined) => renders?.match(/^<([a-z][a-z0-9]*)>$/)?.[1]
/** The element a part draws or is built on: `<button>` is button, `Dialog.Root (radix-ui)` is dialog. */
const drawnBy = (renders: string | undefined) => plainOf(renders) ?? renders?.match(/^([A-Z][A-Za-z0-9]*)(?:\.Root)?(?:\s|$)/)?.[1]?.toLowerCase()
const pxOf = (length: string) => {
  const m = /^(-?\d*\.?\d+)(px|rem)?$/.exec(length.trim())
  return m ? Number(m[1]) * (m[2] === 'rem' ? 16 : 1) : undefined
}

export function systemFrom(source: SystemSource): System {
  const tags = htmlElements()
  const elements = new Map<string, Stand[]>()
  const parts = new Map<string, Stand>()
  const standing = new Set<string>()
  const add = (element: string, stand: Stand) => {
    const now = elements.get(element) ?? []
    if (!now.some(s => s.file === stand.file)) elements.set(element, [...now, stand])
  }
  // A component stands for an element when its main part draws that element, or is built on a primitive of its
  // name, and it is named for it: Button draws <button>, Native select draws <select>, Dialog is built on Dialog.
  for (const [file, entry] of Object.entries(source.components)) {
    const all = source.docs[`component/${file}`]?.parts ?? []
    for (const part of all) parts.set(part.name, { name: part.name, file })
    const main = all.find(part => part.name === pascal(entry.name))
    const element = drawnBy(main?.renders)
    if (!main || !element || !tags.has(element) || !(file === element || file.endsWith(`-${element}`))) continue
    standing.add(file)
    add(element, { name: main.name, file })
  }
  // Its other parts stand for the plain elements they draw, when no other component of thread draws them as a matter
  // of course: Table's rows and cells, Native select's options. A <div> or <button> inside a card is no one's.
  const everyday = new Set(Object.keys(source.components).filter(file => !standing.has(file)).flatMap(file => (source.docs[`component/${file}`]?.parts ?? []).map(p => plainOf(p.renders)).filter((e): e is string => !!e)))
  for (const file of standing) {
    for (const part of source.docs[`component/${file}`]?.parts ?? []) {
      const element = plainOf(part.renders)
      if (element && !everyday.has(element) && !(elements.get(element) ?? []).some(s => s.file === file)) add(element, { name: part.name, file })
    }
  }
  // An input of a type thread has a component for, by name: checkbox is Checkbox, radio is Radio group.
  const inputs = new Map<string, Stand>()
  for (const [file, entry] of Object.entries(source.components)) {
    const type = file.split('-')[0]!
    const main = source.docs[`component/${file}`]?.parts.find(part => part.name === pascal(entry.name))
    if (main && ['checkbox', 'radio'].includes(type) && !inputs.has(type)) inputs.set(type, { name: main.name, file })
  }
  // What a part is built on, as its docs say it: `Dialog.Content (radix-ui)` is radix-ui's Dialog. Code that takes the
  // same primitive from the library skips thread's look; code that takes the library's other pieces (recharts' Bar
  // inside thread's Chart, sonner's toast) is using thread as it is meant to be used.
  const builtOn = new Map<string, Map<string, Stand[]>>()
  for (const [file, entry] of Object.entries(source.components)) {
    const all = source.docs[`component/${file}`]?.parts ?? []
    const main = all.find(part => part.name === pascal(entry.name)) ?? all[0]
    for (const part of all) {
      const m = /^([A-Z][A-Za-z0-9]*)(?:\.[\w.]+)?\s+\(([^)]+)\)$/.exec(part.renders ?? '')
      if (!m || !main || packageOf(m[2]!) === ICONS) continue
      const primitives = builtOn.get(m[2]!) ?? new Map<string, Stand[]>()
      const stands = primitives.get(m[1]!) ?? []
      if (!stands.some(s => s.file === file)) primitives.set(m[1]!, [...stands, { name: main.name, file }])
      builtOn.set(m[2]!, primitives)
    }
  }
  const colours = Object.entries(source.colourGroups).flatMap(([group, roles]) => Object.entries(roles).map(([role, c]) => ({ role, value: c.value, hex: source.toHex(c.value), brand: c.brand, group })))
  const base = pxOf(source.radius) ?? 0
  const radii = [...source.tokensCss.matchAll(/--radius-([\w-]+):\s*(?:var\(--radius\)|calc\(var\(--radius\)\s*\*\s*([\d.]+)\))/g)].map(m => ({ name: m[1]!, px: Math.round(base * Number(m[2] ?? 1) * 10) / 10 }))
  return {
    elements,
    inputs,
    parts,
    builtOn,
    colours,
    times: Object.entries(source.motion.time).map(([name, v]) => ({ name, ms: parseFloat(v) * (/\ds$/.test(v) && !v.endsWith('ms') ? 1000 : 1) })),
    eases: Object.entries(source.motion.ease).map(([name, value]) => ({ name, value })),
    types: Object.entries(source.styles).map(([name, s]) => ({ name, px: pxOf(s.size) ?? 0, lineHeight: s.lineHeight })),
    radii,
    toHex: source.toHex,
  }
}

/** The System of the thread in a checkout: `src` is thread's src folder. */
export async function systemOf(src: string, load: <T>(file: string) => Promise<T>): Promise<System> {
  const [{ COMPONENTS }, tokens, colour] = await Promise.all([
    load<{ COMPONENTS: SystemSource['components'] }>(join(src, 'components.ts')),
    load<{ colourGroups: SystemSource['colourGroups']; motion: SystemSource['motion']; typography: { styles: SystemSource['styles'] }; radius: { value: string } }>(join(src, 'tokens.ts')),
    load<{ toHex: (value: string) => string }>(join(src, 'colour.ts')),
  ])
  return systemFrom({
    components: COMPONENTS,
    docs: JSON.parse(readFileSync(join(src, 'docs.json'), 'utf8')),
    colourGroups: tokens.colourGroups,
    toHex: colour.toHex,
    motion: tokens.motion,
    styles: tokens.typography.styles,
    tokensCss: readFileSync(join(src, 'tokens.css'), 'utf8'),
    radius: tokens.radius.value,
  })
}

/** One line that breaks a rule, and the sentence that says what to use instead. */
export interface Finding {
  readonly line: number
  readonly rule: Rule
  readonly sentence: string
}

// ---- Colour ----

/** The named colours of CSS. thread's blue, red, green and violet share names with four of them, but not values. */
const NAMED = new Set('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'.split(' '))
/** The two named colours whose values code most often means. */
const NAMED_HEX: Readonly<Record<string, string>> = { white: '#ffffff', black: '#000000' }
const HEX = /(?<![\w&#/-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g
const COLOUR_FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([^()]*\)/gi

/** Where a colour was found, which says how its token is written there. */
type Where = { readonly in: 'css' } | { readonly in: 'code' } | { readonly in: 'class'; readonly utility: string }
const tokenIn = (role: string, where: Where) => (where.in === 'css' ? `\`var(--${role})\`` : where.in === 'class' ? `\`${where.utility}-${role}\`` : `\`colourOf('${role}')\` from \`@brgv/thread\``)

function hexOf(literal: string, toHex?: (value: string) => string): string | undefined {
  const value = literal.trim().toLowerCase()
  if (NAMED_HEX[value]) return NAMED_HEX[value]
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(value)
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
  if (/^#[0-9a-f]{6}$/.test(value)) return value
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*(?:1|100%)\s*)?\)$/.exec(value)
  if (rgb) return `#${rgb.slice(1, 4).map(c => Number(c).toString(16).padStart(2, '0')).join('')}`
  try {
    return toHex?.(value)
  } catch {
    return undefined
  }
}

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const distance = (a: string, b: string) => Math.hypot(...channels(a).map((c, i) => c - channels(b)[i]!))
const SPECIAL = /^(chart-|sidebar-|ring$|input$|border$)/

const normal = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').trim()
/** The roles whose value a colour written out is exactly. */
const sameAs = (literal: string, system: System) => system.colours.filter(c => normal(c.value) === normal(literal) || (c.value.startsWith('#') && hexOf(c.value) === hexOf(literal)))
/** The names to offer for roles of one value: the interface role components read, and the brand colour's own name. */
function namesOf(roles: readonly Swatch[]): string[] {
  const interfaceRole = roles.find(c => c.group === 'Interface' && !SPECIAL.test(c.role))
  const brandRole = roles.find(c => c.role === c.brand)
  const names = [...new Set([interfaceRole, brandRole].filter((c): c is Swatch => !!c).map(c => c.role))]
  return names.length ? names : roles.slice(0, 1).map(c => c.role)
}

/** The sentence for a colour written out: the token it is, or the nearest. */
function colourSentence(literal: string, where: Where, system: System): string {
  const shown = `\`${literal.length > 40 ? `${literal.slice(0, 39)}…` : literal}\``
  const role = system.colours.find(c => c.role === literal.toLowerCase())
  if (role && NAMED.has(literal.toLowerCase()) && !NAMED_HEX[literal.toLowerCase()]) return `${shown} is the browser's ${literal}, not brgv's: use ${tokenIn(role.role, where)}`
  const exact = namesOf(sameAs(literal, system))
  if (exact.length) return `${shown} is thread's ${exact.map(n => `\`${n}\``).join(' and ')}: use ${exact.map(n => tokenIn(n, where)).join(' or ')}, not the value`
  const hex = hexOf(literal, system.toHex)
  if (hex) {
    const nearest = [...system.colours].sort((a, b) => distance(hex, a.hex) - distance(hex, b.hex))[0]!
    return `thread has no colour ${shown}: use the nearest, ${tokenIn(nearest.role, where)} (${nearest.hex}), or ask Bhargav for a new one`
  }
  return `${shown} is not one of thread's colours: use one of its colour tokens, such as ${tokenIn('foreground', where)}, or ask Bhargav for a new one`
}

// ---- Motion ----

const TIME = /(?<![\w.#-])(\d*\.?\d+)(ms|s)(?![\w-])/g
const EASE_WORDS = /(?<![\w-])(ease-in-out|ease-out|ease-in|ease|linear|step-start|step-end)(?![\w-])/g
const EASE_FN = /\b(?:cubic-bezier|steps|linear)\([^()]*\)/g

type MotionWhere = 'css' | 'code' | 'class'
const timeToken = (name: string, where: MotionWhere) => (where === 'css' ? `\`var(--time-${name})\`` : where === 'class' ? `\`duration-(--time-${name})\`` : `\`motion.time.${name}\` from \`@brgv/thread\``)
const easeToken = (name: string, where: MotionWhere) => (where === 'css' ? `\`var(--ease-${name})\`` : where === 'class' ? `\`ease-(--ease-${name})\`` : `\`motion.ease['${name}']\` from \`@brgv/thread\``)

function timeSentence(written: string, ms: number, where: MotionWhere, system: System): string {
  const same = system.times.filter(t => t.ms === ms)
  if (same.length) return `\`${written}\` is thread's ${same.map(t => `\`time-${t.name}\``).join(' and ')}: use ${same.map(t => timeToken(t.name, where)).join(' or ')}, not the value`
  const nearest = [...system.times].sort((a, b) => Math.abs(a.ms - ms) - Math.abs(b.ms - ms))[0]!
  return `\`${written}\` is not a motion token: use the nearest, ${timeToken(nearest.name, where)} (${nearest.ms}ms), or ask Bhargav for a new one`
}

const bezier = (value: string) => value.match(/-?\d*\.?\d+/g)?.map(Number)
function easeSentence(written: string, where: MotionWhere, system: System): string {
  const word = written.toLowerCase()
  const named = system.eases.find(e => `ease-${e.name}` === word)
  if (named) return `\`${written}\` is the browser's easing, not brgv's: use ${easeToken(named.name, where)}`
  const numbers = bezier(written)
  const same = written.startsWith('cubic-bezier') ? system.eases.find(e => JSON.stringify(bezier(e.value)) === JSON.stringify(numbers)) : undefined
  if (same) return `\`${written}\` is thread's \`ease-${same.name}\`: use ${easeToken(same.name, where)}, not the value`
  return `\`${written}\` is not one of brgv's easings: use ${system.eases.map(e => easeToken(e.name, where)).join(' or ')}, or ask Bhargav for a new one`
}

/** The times and easings written out in a CSS value. Zero is no time, so it needs no token. */
function motionIn(value: string, where: MotionWhere, system: System, easings: boolean): { at: number; sentence: string }[] {
  const found: { at: number; sentence: string }[] = []
  const blank = value.replace(/var\([^()]*\)/g, m => ' '.repeat(m.length))
  for (const m of blank.matchAll(TIME)) {
    const ms = Number(m[1]) * (m[2] === 's' ? 1000 : 1)
    if (ms !== 0) found.push({ at: m.index!, sentence: timeSentence(m[0], ms, where, system) })
  }
  if (easings) {
    const plain = blank.replace(EASE_FN, (m, offset: number) => {
      found.push({ at: offset, sentence: easeSentence(m, where, system) })
      return ' '.repeat(m.length)
    })
    for (const m of plain.matchAll(EASE_WORDS)) found.push({ at: m.index!, sentence: easeSentence(m[0], where, system) })
  }
  return found
}

// ---- Tailwind classes ----

const COLOUR_UTILITIES = '(ring-offset|inset-shadow|drop-shadow|border(?:-[xytrblse])?|placeholder|decoration|outline|divide|accent|shadow|stroke|caret|ring|fill|from|text|via|bg|to)'
const COLOUR_UTILITY = new RegExp(`^${COLOUR_UTILITIES}$`)
const COLOURED = new RegExp(`^${COLOUR_UTILITIES}-(.+?)(?:/[\\w.]+)?$`)
const SPACING_UTILITY = /^(p[xytrblse]?|m[xytrblse]?|gap(?:-[xy])?|space-[xy]|inset(?:-[xy])?|top|right|bottom|left|start|end|w|h|size|min-w|min-h|max-w|max-h|translate(?:-[xyz])?|scroll-[mp][xytrblse]?|indent|basis)$/
const TYPE_UTILITY = /^(text|leading|tracking|font)$/
const RADIUS_UTILITY = /^rounded(?:-[a-z]{1,2})?$/
const MOTION_UTILITY = /^(duration|delay|ease|animate)$/
const PALETTE = /^([a-z]+)-(?:50|[1-9]00|950)$/
const ONLY_VAR = /^(?:[a-z-]+:)?(?:var\(--[\w-]+(?:,[^()]*)?\)|--[\w-]+)$/
const short = (text: string) => (text.length > 44 ? `${text.slice(0, 43)}…` : text)

/** The utility of a class, without its variants (`hover:`, `md:`, `[&>svg]:`), its `!` and its minus. */
function utilityOf(token: string): string {
  let depth = 0
  let last = 0
  for (let i = 0; i < token.length; i++) {
    const c = token[i]
    if (c === '[' || c === '(') depth++
    else if (c === ']' || c === ')') depth--
    else if (c === ':' && depth === 0) last = i + 1
  }
  return token.slice(last).replace(/^!|!$/g, '').replace(/^-/, '')
}

/** What breaks a rule in one class, if anything. */
function classFinding(token: string, system: System): { rule: Rule; sentence: string } | undefined {
  const utility = utilityOf(token)
  const property = /^\[([a-z-]+):(.+)\]$/.exec(utility)
  const arbitrary = /^([a-z][a-z0-9-]*?)-\[(.+)\](?:\/[\w.]+)?$/.exec(utility)
  if (property || arbitrary) {
    const name = property ? property[1]! : arbitrary![1]!
    const value = (property ? property[2]! : arbitrary![2]!).replace(/_/g, ' ')
    if (ONLY_VAR.test(value) || !/\d|#|[a-z]{3,}\(/i.test(value.replace(/var\([^()]*\)/g, ''))) {
      const colourWord = !property && COLOUR_UTILITY.test(name) && NAMED.has(value.toLowerCase())
      if (!colourWord) return undefined
    }
    const colour = value.match(HEX)?.[0] ?? value.match(COLOUR_FN)?.[0] ?? (NAMED.has(value.toLowerCase()) ? value : undefined)
    const utilityName = property ? (/color|background|fill|stroke/.test(name) ? 'bg' : name) : name
    if (colour) return { rule: 'colour', sentence: colourSentence(colour, { in: 'class', utility: COLOUR_UTILITY.test(utilityName) ? utilityName : 'bg' }, system) }
    if (MOTION_UTILITY.test(name) || /^(transition|animation)/.test(name)) {
      const time = [...value.matchAll(TIME)][0]
      if (time) return { rule: 'motion', sentence: timeSentence(time[0], Number(time[1]) * (time[2] === 's' ? 1000 : 1), 'class', system) }
      if (name === 'ease' || /timing/.test(name)) return { rule: 'motion', sentence: easeSentence(value, 'class', system) }
      return undefined
    }
    if (property) return undefined
    const px = pxOf(value)
    if (SPACING_UTILITY.test(name)) {
      const step = px === undefined ? undefined : Math.round(px / 2) / 2
      const near = step === undefined ? '' : `: the nearest step is \`${name}-${step}\` (${step * 4}px)`
      return { rule: 'arbitrary', sentence: `Use the spacing scale, Tailwind's 4px steps, not \`${short(token)}\`${near}${px === undefined ? '; a value worked out at run time reaches a class as a custom property' : ''}` }
    }
    if (TYPE_UTILITY.test(name)) {
      if (px === undefined) return { rule: 'arbitrary', sentence: `Use one of thread's type styles, not \`${short(token)}\`: \`font: var(--type-body)\` sets size, weight, line height and face at once` }
      const nearest = [...system.types].sort((a, b) => Math.abs(a.px - px) - Math.abs(b.px - px))[0]!
      return { rule: 'arbitrary', sentence: `Use one of thread's type styles, not \`${short(token)}\`: the nearest is \`--type-${nearest.name}\` (${nearest.px}px/${nearest.lineHeight}), set with \`font: var(--type-${nearest.name})\`` }
    }
    if (RADIUS_UTILITY.test(name)) {
      if (/^\d+(\.\d+)?%$/.test(value.trim()) && parseFloat(value) >= 50) return { rule: 'arbitrary', sentence: `Use \`rounded-full\`, not \`${short(token)}\`` }
      const nearest = px === undefined ? undefined : [...system.radii].sort((a, b) => Math.abs(a.px - px) - Math.abs(b.px - px))[0]
      return { rule: 'arbitrary', sentence: `Use the radius scale, not \`${short(token)}\`${nearest ? `: the nearest is \`rounded-${nearest.name}\` (${nearest.px}px)` : ': `rounded-sm` to `rounded-4xl`, or `rounded-(--control-radius)`'}` }
    }
    return undefined
  }
  const palette = COLOURED.exec(utility)
  if (palette) {
    const colour = palette[2]!
    const hue = PALETTE.exec(colour)?.[1]
    if (NAMED_HEX[colour]) {
      const names = namesOf(sameAs(colour, system))
      return { rule: 'colour', sentence: `\`${utility}\` is Tailwind's ${colour}: use thread's ${names.map(n => `\`${palette[1]}-${n}\``).join(' or ')}` }
    }
    if (hue && !system.colours.some(c => c.role === colour)) {
      const ours = system.colours.find(c => c.role === hue)
      return { rule: 'colour', sentence: `Use a class of one of thread's colours, such as \`${palette[1]}-${ours ? ours.role : 'foreground'}\`, not Tailwind's \`${utility}\`` }
    }
  }
  const timed = /^(duration|delay)-(\d+)$/.exec(utility)
  if (timed && timed[2] !== '0') return { rule: 'motion', sentence: timeSentence(utility, Number(timed[2]), 'class', system) }
  if (/^ease-(linear|in)$/.test(utility)) return { rule: 'motion', sentence: `\`${utility}\` is not one of brgv's easings: use \`ease-out\` or \`ease-in-out\`, which read thread's` }
  return undefined
}

// ---- Inline style ----

const camel = (key: string) => key.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
function familyOf(key: string): 'colour' | 'spacing' | 'type' | 'radius' | 'motion' | undefined {
  if (/^(padding|margin)(Top|Right|Bottom|Left|Inline|Block)?(Start|End)?$|^(gap|rowGap|columnGap)$/.test(key)) return 'spacing'
  if (/^(font|fontSize|fontFamily|fontWeight|lineHeight|letterSpacing)$/.test(key)) return 'type'
  if (/^border(Top|Bottom|Start|End)?(Left|Right|Start|End)?Radius$/.test(key)) return 'radius'
  if (/^(color|background|backgroundColor|border(Top|Right|Bottom|Left|Block|Inline)?(Start|End)?(Color)?|outline(Color)?|fill|stroke|caretColor|accentColor|textDecorationColor|columnRuleColor|stopColor|floodColor|lightingColor)$/.test(key)) return 'colour'
  if (/^(transition|animation)/.test(key)) return 'motion'
  return undefined
}

/** The Tailwind utility that sets a colour property. */
const utilityFor = (key: string) => (key === 'color' ? 'text' : key.startsWith('border') ? 'border' : key.startsWith('outline') ? 'outline' : key === 'fill' || key === 'stroke' ? key : key === 'caretColor' ? 'caret' : key === 'accentColor' ? 'accent' : key === 'textDecorationColor' ? 'decoration' : 'bg')

function styleHint(family: 'colour' | 'spacing' | 'type' | 'radius', key: string, value: string): string {
  if (family === 'colour') {
    const role = /colourOf\(\s*['"]([\w-]+)['"]\s*\)|var\(--([\w-]+)\)/.exec(value)
    const name = role ? (role[1] ?? role[2]) : key === 'color' ? 'foreground' : key.startsWith('border') ? 'border' : 'background'
    return `a class that reads a colour token, such as \`${utilityFor(key)}-${name}\`, or \`var(--${name})\` in the app's CSS`
  }
  if (family === 'spacing') return "a class on the spacing scale, such as `p-4` (Tailwind's 4px steps); a value worked out at run time reaches the class as a custom property, `style={{ '--pad': … }}`"
  if (family === 'type') return "a class that sets one of thread's type styles: `font: var(--type-body)`"
  return 'a class on the radius scale, such as `rounded-lg`, or `var(--radius)` in CSS'
}

// ---- Reading a file ----

const COLOUR_ATTRIBUTES = /^(fill|stroke|color|stopColor|floodColor|lightingColor)$/
const MOTION_KEY = /^(duration|delay|easing|ease)$|(Duration|Delay|Easing)$/
const CODE = /\.(tsx?|jsx?|mjs|cjs)$/
/** The files the rules read: code and CSS, not type declarations. */
export const isChecked = (file: string) => (CODE.test(file) || file.endsWith('.css')) && !file.endsWith('.d.ts')

let project: Project | undefined

/** Every line of a file that breaks a rule, with its sentence. */
export function findingsIn(file: string, code: string, system: System): Finding[] {
  const found = new Map<string, Finding>()
  const add = (line: number, rule: Rule, sentence: string) => {
    const key = `${line} ${rule} ${sentence}`
    if (!found.has(key)) found.set(key, { line, rule, sentence })
  }
  if (file.endsWith('.css')) cssFindings(code, system, add)
  else if (CODE.test(file)) codeFindings(file, code, system, add)
  return [...found.values()].sort((a, b) => a.line - b.line)
}

type Add = (line: number, rule: Rule, sentence: string) => void
const lineAt = (text: string, at: number) => text.slice(0, at).split('\n').length

function cssFindings(code: string, system: System, add: Add) {
  const text = code.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
  for (const m of text.matchAll(/([-\w]+)\s*:\s*([^;{}]*?)\s*(?=;|\})/g)) {
    const [, property, value] = m as unknown as [string, string, string]
    const start = m.index! + m[0].length - value.length
    const at = (offset: number) => lineAt(text, start + offset)
    const custom = property.startsWith('--')
    const masked = value.replace(/(["'])(?:\\.|(?!\1).)*\1|url\([^)]*\)/g, s => ' '.repeat(s.length))
    for (const c of masked.matchAll(HEX)) add(at(c.index!), 'colour', colourSentence(c[0], { in: 'css' }, system))
    for (const c of masked.matchAll(COLOUR_FN)) add(at(c.index!), 'colour', colourSentence(c[0], { in: 'css' }, system))
    if (custom || /^(color|background|border|outline|fill|stroke|caret|accent|text-decoration|box-shadow|text-shadow|column-rule|stop-color|flood-color|lighting-color)/.test(property)) {
      const words = masked.replace(/var\([^()]*\)/g, s => ' '.repeat(s.length))
      for (const w of words.matchAll(/[a-zA-Z]+/g)) if (NAMED.has(w[0].toLowerCase()) && !/[\w-]/.test(words[w.index! - 1] ?? '') && !/[\w-]/.test(words[w.index! + w[0].length] ?? '')) add(at(w.index!), 'colour', colourSentence(w[0], { in: 'css' }, system))
    }
    if (custom || /^(transition|animation)/.test(property)) for (const t of motionIn(masked, 'css', system, !custom || /ease|bezier|linear/.test(masked))) add(at(t.at), 'motion', t.sentence)
  }
}

const isIntrinsic = (tag: string) => /^[a-z][a-z0-9]*$/.test(tag)
const unwrap = (node: Node | undefined): Node | undefined => {
  let n = node
  while (n && (Node.isAsExpression(n) || Node.isParenthesizedExpression(n) || Node.isSatisfiesExpression(n))) n = n.getExpression()
  return n
}
const attributeOf = (element: JsxOpeningElement | JsxSelfClosingElement, name: string) =>
  element.getAttributes().find((a): a is JsxAttribute => Node.isJsxAttribute(a) && a.getNameNode().getText() === name)
const stringOf = (attribute: JsxAttribute | undefined) => {
  const init = attribute?.getInitializer()
  return init && Node.isStringLiteral(init) ? init.getLiteralText() : undefined
}
/** The element a JSX element sits directly in, if it sits in one. */
const parentElement = (element: JsxOpeningElement | JsxSelfClosingElement) => {
  const own = Node.isJsxOpeningElement(element) ? element.getParent() : element
  const parent = own.getParent()
  return parent && Node.isJsxElement(parent) ? parent.getOpeningElement() : undefined
}

function codeFindings(file: string, code: string, system: System, add: Add) {
  project ??= new Project({ useInMemoryFileSystem: true, compilerOptions: { jsx: ts.JsxEmit.Preserve, allowJs: true } })
  const source: SourceFile = project.createSourceFile(`/checked${file.match(/\.\w+$/)![0].replace(/\.(mjs|cjs)$/, '.js')}`, code, { overwrite: true })
  const line = (node: Node) => node.getStartLineNumber()
  const lineOfPos = (pos: number) => source.getLineAndColumnAtPos(pos).line
  /** Literals the style rule already answers for: the value of a property it moves into a class. */
  const answered = new Set<Node>()

  const refused = (element: JsxOpeningElement | JsxSelfClosingElement) => {
    const tag = element.getTagNameNode().getText()
    if (!isIntrinsic(tag) || !system.elements.has(tag)) return false
    const parent = parentElement(element)
    const asChild = parent && attributeOf(parent, 'asChild')
    const init = asChild?.getInitializer()
    return !(asChild && (!init || init.getText() === '{true}') && !isIntrinsic(parent.getTagNameNode().getText()))
  }

  const element = (node: JsxOpeningElement | JsxSelfClosingElement) => {
    const tag = node.getTagNameNode().getText()
    if (refused(node)) {
      // Only the outermost: a raw <select> answers for its <option>s.
      let up: Node | undefined = node.getParent()
      let inside = false
      for (; up; up = up.getParent()) if (Node.isJsxElement(up) && up.getOpeningElement() !== node && refused(up.getOpeningElement())) inside = true
      if (!inside) {
        const type = tag === 'input' ? stringOf(attributeOf(node, 'type')) : undefined
        const stands = (type && system.inputs.get(type) && [system.inputs.get(type)!]) || system.elements.get(tag)!
        add(line(node), 'components', `Use ${stands.map(use).join(' or ')}, not \`<${tag}${type ? ` type="${type}"` : ''}>\``)
      }
    }
    for (const attribute of node.getAttributes()) {
      if (!Node.isJsxAttribute(attribute)) continue
      const name = attribute.getNameNode().getText()
      const init = attribute.getInitializer()
      const expression = init && Node.isJsxExpression(init) ? unwrap(init.getExpression()) : undefined
      if (name === 'style' && expression && Node.isObjectLiteralExpression(expression)) style(expression)
      else if (COLOUR_ATTRIBUTES.test(name) && init && Node.isStringLiteral(init)) {
        const value = init.getLiteralText()
        const colour = value.match(HEX)?.[0] ?? value.match(COLOUR_FN)?.[0] ?? (NAMED.has(value.toLowerCase()) ? value : undefined)
        if (colour) add(line(init), 'colour', colourSentence(colour, { in: 'code' }, system))
      } else if (MOTION_KEY.test(name)) motionValue(init && Node.isJsxExpression(init) ? init.getExpression() : init)
    }
  }

  const style = (object: ObjectLiteralExpression) => {
    for (const property of object.getProperties()) {
      if (!Node.isPropertyAssignment(property)) continue
      const nameNode = property.getNameNode()
      const key = camel(Node.isStringLiteral(nameNode) ? nameNode.getLiteralText() : nameNode.getText())
      if (key.startsWith('--')) continue
      const family = familyOf(key)
      const value = property.getInitializer()
      if (!family || !value) continue
      if (family === 'motion') {
        const text = unwrap(value)
        if (text && (Node.isStringLiteral(text) || Node.isNoSubstitutionTemplateLiteral(text))) {
          for (const t of motionIn(text.getLiteralText(), 'css', system, true)) add(lineOfPos(text.getStart() + 1 + t.at), 'motion', t.sentence)
          answered.add(text)
        }
        continue
      }
      add(line(property), 'style', `Move \`${key}\` out of \`style\` into ${styleHint(family, key, value.getText())}`)
      value.forEachDescendant(d => void answered.add(d))
      answered.add(value)
    }
  }

  const motionValue = (value: Node | undefined) => {
    const v = unwrap(value)
    if (!v) return
    if (Node.isNumericLiteral(v) && v.getLiteralValue() !== 0) {
      const n = v.getLiteralValue()
      const ms = n < 10 ? n * 1000 : n
      add(line(v), 'motion', timeSentence(`${v.getText()}`, ms, 'code', system).replace(/^`([\d.]+)`/, `\`${v.getText()}\` (${n < 10 ? 's' : 'ms'})`))
      answered.add(v)
    } else if (Node.isStringLiteral(v) || Node.isNoSubstitutionTemplateLiteral(v)) {
      const text = v.getLiteralText()
      const times = motionIn(text, 'code', system, true)
      const words = times.length ? times : /^[a-z]+(?:[A-Z][a-z]+)*$/.test(text) && /ease|linear/i.test(text) ? [{ at: 0, sentence: easeSentence(text, 'code', system) }] : []
      for (const t of words) add(line(v), 'motion', t.sentence)
      answered.add(v)
    }
  }

  /** An import: its module, and the names it takes, or `*` for the whole module. */
  const imported = (specifier: string, at: Node, names: readonly string[]) => {
    if (listed(OTHER_ICON_SETS, specifier)) return add(line(at), 'imports', `Use icons from \`${ICONS}\`, the one icon set brgv uses, not \`${specifier}\``)
    const built = system.builtOn.get(specifier) ?? system.builtOn.get(packageOf(specifier))
    if (built) {
      if (names.includes('*')) return add(line(at), 'imports', `Use thread's components (\`@brgv/thread/ui/…\`), not all of \`${specifier}\`: thread builds on it, with brgv's look; take only the pieces thread has no part for`)
      for (const name of names) {
        const stands = built.get(name)
        if (stands) add(line(at), 'imports', `Use ${stands.map(use).join(' or ')}, not \`${name}\` from \`${specifier}\`: thread's is built on it, with brgv's look`)
      }
      return
    }
    if (listed(OTHER_KITS, specifier)) add(line(at), 'imports', `Use thread's components (\`@brgv/thread/ui/…\`), not \`${specifier}\`: brgv's interface comes from thread`)
  }

  source.forEachDescendant(node => {
    if (Node.isJsxOpeningElement(node) || Node.isJsxSelfClosingElement(node)) return element(node)
    if (Node.isImportDeclaration(node)) {
      if (node.isTypeOnly()) return
      const names = [...node.getNamedImports().filter(n => !n.isTypeOnly()).map(n => n.getName()), ...(node.getDefaultImport() ? [node.getDefaultImport()!.getText()] : []), ...(node.getNamespaceImport() ? ['*'] : [])]
      return imported(node.getModuleSpecifierValue(), node, names)
    }
    if (Node.isExportDeclaration(node)) {
      const specifier = node.getModuleSpecifierValue()
      if (specifier && !node.isTypeOnly()) imported(specifier, node, node.hasNamedExports() ? node.getNamedExports().map(n => n.getName()) : ['*'])
      return
    }
    if (Node.isCallExpression(node)) {
      const callee = node.getExpression()
      const [first] = node.getArguments()
      if ((callee.getKind() === SyntaxKind.ImportKeyword || callee.getText() === 'require') && first && Node.isStringLiteral(first)) imported(first.getLiteralText(), node, ['*'])
      return
    }
    if (Node.isPropertyAssignment(node)) {
      const nameNode = node.getNameNode()
      const key = Node.isStringLiteral(nameNode) ? nameNode.getLiteralText() : nameNode.getText()
      if (MOTION_KEY.test(key) && !answered.has(node.getInitializer() ?? node)) motionValue(node.getInitializer())
      return
    }
    const literal = Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node) || Node.isTemplateHead(node) || Node.isTemplateMiddle(node) || Node.isTemplateTail(node)
    if (!literal || answered.has(node)) return
    const parent = node.getParent()
    if (parent && (Node.isImportDeclaration(parent) || Node.isExportDeclaration(parent) || Node.isExternalModuleReference(parent) || Node.isCallExpression(parent) && (parent.getExpression().getKind() === SyntaxKind.ImportKeyword || parent.getExpression().getText() === 'require'))) return
    if (parent && (Node.isPropertyAssignment(parent) || Node.isPropertySignature(parent)) && parent.getNameNode() === node) return
    const attribute = node.getFirstAncestor(a => Node.isJsxAttribute(a) || Node.isJsxElement(a) || Node.isJsxSelfClosingElement(a))
    if (attribute && Node.isJsxAttribute(attribute) && !['className', 'class', 'style'].includes(attribute.getNameNode().getText())) return
    const text = Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node) ? node.getLiteralText() : (node.compilerNode as ts.TemplateLiteralLikeNode).text
    scanText(text, node.getStart() + 1)
  })

  /** A string in code: the classes in it, then any colour or motion value written out in it. */
  function scanText(text: string, start: number) {
    const covered: [number, number][] = []
    for (const token of text.matchAll(/\S+/g)) {
      const hit = classFinding(token[0].replace(/^['"`]|['"`,]$/g, ''), system)
      if (!hit) continue
      covered.push([token.index!, token.index! + token[0].length])
      add(lineOfPos(start + token.index!), hit.rule, hit.sentence)
    }
    const free = (at: number) => !covered.some(([a, b]) => at >= a && at < b)
    for (const c of [...text.matchAll(HEX), ...text.matchAll(COLOUR_FN)]) if (free(c.index!)) add(lineOfPos(start + c.index!), 'colour', colourSentence(c[0], { in: 'code' }, system))
    const lone = /^\s*\d*\.?\d+m?s\s*$/.test(text)
    const transition = new RegExp(TIME.source).test(text) && (new RegExp(EASE_WORDS.source).test(text) || new RegExp(EASE_FN.source).test(text))
    if (lone || transition || /\b(cubic-bezier|steps)\(/.test(text)) {
      for (const t of motionIn(text, 'code', system, !lone)) if (free(t.at)) add(lineOfPos(start + t.at), 'motion', t.sentence)
    }
  }
}

// ---- The escape mark ----

/** A `brgv-allow` mark: the line it is on, the lines it passes, and why. */
export interface Mark {
  readonly line: number
  readonly covers: readonly number[]
  /** Empty when the mark gives none. */
  readonly reason: string
}

/** Every mark in a file. `// brgv-allow: <reason>` passes its own line; a mark alone on its line, such as
 * `{/* brgv-allow: <reason> *\/}` in JSX or a CSS comment, passes the next line too. */
export function marksIn(code: string): Mark[] {
  const marks: Mark[] = []
  code.split('\n').forEach((text, i) => {
    const m = /(\/\/|\/\*)\s*brgv-allow\b(.*)$/.exec(text)
    if (!m) return
    const rest = m[2]!.replace(/\*\/.*$/, '')
    const reason = /^\s*:/.test(rest) ? rest.replace(/^\s*:/, '').trim() : ''
    const before = text.slice(0, m.index).trim()
    const line = i + 1
    marks.push({ line, covers: before === '' || before === '{' ? [line, line + 1] : [line], reason })
  })
  return marks
}

// ---- Judging ----

/** A file to judge: its path from the checkout's top, its text, the lines the rules hold it to (all, or those the
 * branch changes), and the lines new on the branch, when known. */
export interface Judged {
  readonly file: string
  readonly code: string
  readonly lines: ReadonlySet<number> | 'all'
  readonly changed?: ReadonlySet<number> | 'all'
}

/** A mark as the answer lists it: where it is, why, the rules it passes, and whether the branch adds it. */
export interface Allowed {
  readonly file: string
  readonly line: number
  readonly reason: string
  readonly passes: readonly Rule[]
  readonly new?: boolean
}

const has = (lines: ReadonlySet<number> | 'all', line: number) => lines === 'all' || lines.has(line)
const at = (file: string, line: number) => `(${file}:${line}).`

/** What breaks the rules in the files, as sentences, and every mark in them. A finding on a line a mark with a reason
 * covers passes, and the mark lists the rule. A checked mark with no reason fails, and so does one that passes nothing. */
export function judge(files: readonly Judged[], system: System): { problems: string[]; allowed: Allowed[] } {
  const problems: { file: string; line: number; text: string }[] = []
  const allowed: Allowed[] = []
  for (const { file, code, lines, changed } of files) {
    const marks = marksIn(code)
    const passes = new Map<Mark, Set<Rule>>(marks.map(m => [m, new Set()]))
    for (const finding of findingsIn(file, code, system)) {
      const mark = marks.find(m => m.reason && m.covers.includes(finding.line))
      if (mark) passes.get(mark)!.add(finding.rule)
      else if (has(lines, finding.line)) problems.push({ file, line: finding.line, text: `${finding.sentence} ${at(file, finding.line)}` })
    }
    for (const mark of marks) {
      const passed = [...passes.get(mark)!]
      if (has(lines, mark.line)) {
        if (!mark.reason) problems.push({ file, line: mark.line, text: `A brgv-allow mark needs its reason after a colon, \`// brgv-allow: <why this line cannot use the design system>\` ${at(file, mark.line)}` })
        else if (passed.length === 0) problems.push({ file, line: mark.line, text: `This brgv-allow mark passes nothing, because no rule refuses the line it covers: take it out ${at(file, mark.line)}` })
      }
      allowed.push({ file, line: mark.line, reason: mark.reason, passes: passed, ...(changed ? { new: has(changed, mark.line) } : {}) })
    }
  }
  problems.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
  return { problems: problems.map(p => p.text), allowed }
}
