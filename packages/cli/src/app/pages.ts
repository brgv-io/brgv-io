/* An item's page beside the wheel, drawn by its kind as swatch draws it (apps/swatch/components/renderers): a colour
   as the colour itself, motion as the movement running. Every page starts with the item's name, where it sits and
   what it says. */
import { fieldsOf, type Item } from '@brgv/item'
import { BRAND, Screen, mix } from './screen.ts'

type Rgb = readonly [number, number, number]

const text = BRAND.text ?? [255, 255, 255]
const muted = BRAND['text-muted'] ?? [196, 196, 196]
const line = BRAND.line ?? [117, 117, 117]
const ground = BRAND.ground ?? [0, 0, 0]
const raised = BRAND.raised ?? [20, 20, 20]
const blue = BRAND.blue ?? [61, 112, 255]

const hex = (value: string): Rgb => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)) as unknown as Rgb

/** How long a page keeps moving after it shows, in ms; 0 for a still one. */
export function movingFor(item: Item): number {
  if (item.kind !== 'motion') return 0
  return Math.max(...rowsOf(item.data as Motion).map(r => Math.max(r.time, SETTLE))) + 200
}

/** Draws an item's page from (x, TOP) across `width`, `since` ms after it showed. */
export function page(screen: Screen, item: Item, x: number, top: number, width: number, since: number) {
  for (let row = top - 1; row < screen.height - 2; row++) screen.fill(x - 2, row, width + 3, raised)
  let y = top
  screen.text(x, y++, item.name, { fg: text, bold: true })
  screen.text(x, y++, [item.kind, item.group].filter(Boolean).join(' › '), { fg: line })
  y++
  for (const words of wrap(item.says ?? '', width - 1)) screen.text(x, y++, words, { fg: muted })
  y++
  if (item.kind === 'colour') y = colour(screen, item.data as Colour, x, y, width)
  else if (item.kind === 'motion') y = motion(screen, item.data as Motion, x, y, width, since)
  choices(screen, item, x, y, width)
}

// ---- colour

type Colour = { value: string; source: string; brand?: string; colourOf: string }

const SWATCH_ROWS = 5

/** The colour itself, filled, with words in the brand's text and ground colours on it; then its values. */
function colour(screen: Screen, c: Colour, x: number, y: number, width: number) {
  const fill = hex(c.colourOf)
  const across = Math.min(width - 3, 30)
  // A thin frame, so a colour as dark as the page's own ground still shows where it is.
  const frame = { fg: line, bg: raised }
  screen.text(x, y, `┌${'─'.repeat(across)}┐`, frame)
  for (let row = 1; row <= SWATCH_ROWS; row++) {
    screen.text(x, y + row, '│', frame)
    screen.fill(x + 1, y + row, across, fill)
    screen.text(x + 1 + across, y + row, '│', frame)
  }
  screen.text(x, y + SWATCH_ROWS + 1, `└${'─'.repeat(across)}┘`, frame)
  screen.text(x + 3, y + 2, 'Aa  text', { fg: text, bg: fill, bold: true })
  screen.text(x + 3, y + 4, 'Aa  ground', { fg: ground, bg: fill, bold: true })
  y += SWATCH_ROWS + 3
  const rows: [string, string][] = [
    ['Value', c.value],
    ['Source', c.brand ? `${c.source}: ${c.brand}` : c.source],
    ['For the engine', c.colourOf],
  ]
  for (const [term, value] of rows) {
    screen.text(x, y, term, { fg: line })
    screen.text(x + 16, y++, value.slice(0, width - 17), { fg: text })
  }
  return y + 1
}

// ---- motion

type Motion = { varies: 'time' | 'ease' | 'distance'; tokens: Record<string, string> }

// thread's measures the arrive movement uses when a row does not vary them (tokens.css): its time, its easing, how far
// it travels; and the echoes', which take the settle time, easing in and out.
const ARRIVE = 420
const SETTLE = 900
const OUT = [0.22, 1, 0.36, 1] as const
const IN_OUT = [0.65, 0, 0.35, 1] as const
const TRAVEL = 24
const ECHO_STEP = 7
const ECHOES = 3
// Pixels to a terminal's columns: a cell is about 8 across.
const PX_ACROSS = 8

interface Row {
  readonly name: string
  readonly value: string
  readonly time: number
  readonly ease: readonly number[]
  readonly travel: number
}

function rowsOf(m: Motion): Row[] {
  return Object.entries(m.tokens).map(([name, value]) => ({
    name,
    value,
    time: m.varies === 'time' ? parseFloat(value) : ARRIVE,
    ease: m.varies === 'ease' ? bezierOf(value) : OUT,
    travel: m.varies === 'distance' ? parseFloat(value) : TRAVEL,
  }))
}

const bezierOf = (value: string) => (value.match(/-?[\d.]+/g) ?? []).map(Number)

/** A cubic-bezier easing at `t`: the curve's y where its x is `t`, found by bisection. */
function ease([x1, y1, x2, y2]: readonly number[], t: number) {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s ** 2 * (1 - s) + s ** 3
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (at(x1!, x2!, mid) < t) lo = mid
    else hi = mid
  }
  return at(y1!, y2!, (lo + hi) / 2)
}

/** Each token running the arrive movement in its row: the row comes in from the right, its echoes trailing on that
 * side, the side it comes from, further out than it, catching up and merging into it. A terminal's rows are too coarse
 * for the movement's way down, so it keeps only its way across, and each echo is the outline of the row's edge, as the
 * wheel's lens echoes are. An easing's row draws its curve under it. */
function motion(screen: Screen, m: Motion, x: number, y: number, width: number, since: number) {
  const quiet = mix(line, ground, 0.2)
  for (const row of rowsOf(m)) {
    const words = `${row.name}  ${row.value}`.slice(0, width - 2)
    const p = ease(row.ease, Math.min(1, since / row.time))
    const dx = Math.round(((1 - p) * row.travel * 2) / PX_ACROSS)
    // The echoes, a neutral thing's, in a quiet grey: out beyond the row, coming in, gone once they merge.
    const k = Math.min(1, since / SETTLE)
    if (k < 1) {
      for (let e = 1; e <= ECHOES; e++) {
        const out = (k < 0.3 ? 1.6 - (0.6 * k) / 0.3 : 1 - ease(IN_OUT, (k - 0.3) / 0.7)) * e * ECHO_STEP
        const ex = Math.round((out * 2) / PX_ACROSS)
        if (ex > 0) screen.text(x + dx + words.length + ex, y, '▏', { fg: quiet, bg: raised })
      }
    }
    screen.text(x + dx, y, row.name, { fg: text, bold: true, bg: raised })
    screen.text(x + dx + row.name.length + 2, y, row.value.slice(0, width - row.name.length - 4), { fg: muted, bg: raised })
    if (m.varies === 'ease') {
      curve(screen, row.ease, x, y + 2, Math.min(24, width - 2), CURVE_ROWS, p, Math.min(1, since / row.time))
      y += CURVE_ROWS + 4
    } else y += 2
  }
  screen.text(x, y, 'space  play again', { fg: line })
  return y + 2
}

const CURVE_ROWS = 4

/** An easing's curve in braille, `cols` by `rows`, with a dot where the movement is now. */
function curve(screen: Screen, bezier: readonly number[], x: number, y: number, cols: number, rows: number, p: number, t: number) {
  const w = cols * 2
  const h = rows * 4
  const dots = new Set<number>()
  for (let i = 0; i <= w * 4; i++) {
    const s = i / (w * 4)
    dots.add(Math.round((1 - ease(bezier, s)) * (h - 1)) * w + Math.round(s * (w - 1)))
  }
  const now = Math.round((1 - p) * (h - 1)) * w + Math.round(t * (w - 1))
  const BITS = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]]
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      let bits = 0
      let here = false
      for (let dy = 0; dy < 4; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const dot = (row * 4 + dy) * w + col * 2 + dx
          if (dots.has(dot)) bits |= BITS[dy]![dx]!
          if (dot === now) here = true
        }
      }
      if (here) screen.text(x + col, y + row, '●', { fg: blue, bg: raised })
      else if (bits) screen.text(x + col, y + row, String.fromCodePoint(0x2800 + bits), { fg: line, bg: raised })
    }
  }
}

// ---- every kind: its choices

function choices(screen: Screen, item: Item, x: number, y: number, width: number) {
  const fields = fieldsOf(item.controls)
  if (!fields.length) return
  screen.text(x, y++, 'choices', { fg: line })
  for (const field of fields) {
    const value = field.type === 'number' ? String(field.default) : field.options.map(o => (o === field.default ? `[${o}]` : o)).join('  ')
    screen.text(x, y, field.title.slice(0, 14), { fg: muted })
    screen.text(x + 15, y++, value.slice(0, width - 16), { fg: text })
  }
}

export function wrap(words: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of words.split(/\s+/)) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  if (line) lines.push(line)
  return lines
}
