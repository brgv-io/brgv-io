/* A grid of cells the app paints a frame into, then writes to the terminal in one go. Colours are thread's brand
   tokens, as truecolor. */
import { tokens } from '@brgv/thread'

type Rgb = readonly [number, number, number]

const hex = (value: string): Rgb => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)) as unknown as Rgb

/** thread's brand colours by their brand name (blue, ground, text, text-muted, line, raised…), from its tokens. */
export const BRAND: Readonly<Record<string, Rgb>> = Object.fromEntries(
  Object.values(tokens.colours as Record<string, { value: string; source: string; brand?: string }>)
    .filter(t => t.source === 'brgv' && t.brand && t.value.startsWith('#'))
    .map(t => [t.brand!, hex(t.value)]),
)

/** A colour between two, `t` of the way from `a` to `b`. */
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => Math.round(v + (b[i]! - v) * t)) as unknown as Rgb

export interface Style {
  readonly fg?: Rgb
  readonly bg?: Rgb
  readonly bold?: boolean
}

interface Cell {
  ch: string
  fg?: Style['fg']
  bg?: Style['bg']
  bold?: boolean
}

export class Screen {
  readonly width: number
  readonly height: number
  private cells: Cell[][]

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    this.cells = Array.from({ length: height }, () => Array.from({ length: width }, () => ({ ch: ' ' })))
  }

  /** Writes text from (x, y), clipped to the screen. */
  text(x: number, y: number, text: string, style: Style = {}) {
    if (y < 0 || y >= this.height) return
    const chars = [...text]
    for (let i = 0; i < chars.length; i++) {
      const at = x + i
      if (at < 0 || at >= this.width) continue
      this.cells[y]![at] = { ch: chars[i]!, ...style, bg: style.bg ?? this.cells[y]![at]!.bg }
    }
  }

  /** Paints a run of cells' ground. */
  fill(x: number, y: number, width: number, bg: Rgb) {
    if (y < 0 || y >= this.height) return
    for (let at = Math.max(0, x); at < Math.min(this.width, x + width); at++) this.cells[y]![at]!.bg = bg
  }

  /** The frame as one write: drawn from the top left, inside a synchronized update so it never tears. */
  toString() {
    const ground = BRAND.ground ?? [0, 0, 0]
    let out = '\x1b[?2026h\x1b[H'
    for (let y = 0; y < this.height; y++) {
      let last = ''
      for (const cell of this.cells[y]!) {
        const fg = cell.fg ?? BRAND.text ?? [255, 255, 255]
        const bg = cell.bg ?? ground
        const sgr = `\x1b[0;${cell.bold ? '1;' : ''}38;2;${fg.join(';')};48;2;${bg.join(';')}m`
        if (sgr !== last) out += last = sgr
        out += cell.ch
      }
      if (y < this.height - 1) out += '\r\n'
    }
    return `${out}\x1b[0m\x1b[?2026l`
  }
}
