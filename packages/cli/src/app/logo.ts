/* The logo in a terminal: the engine's own letters and echoes (@brgv/logo), in the small look, drawn in braille dots.
   Each cell is two dots across and four down, so the letters keep their shape at a dozen rows. The front is white
   and filled; each echo is an outline in the look's colours, laid back to front, so the nearer one hides what is
   behind it, as the drawn logo does. The look's glow and blur have no terminal form and are left out. */
import { GLYPHS, clean, layout, pose, still, type Settings } from '@brgv/logo/engine'
import small from '@brgv/logo/looks/brgv-small.json' with { type: 'json' }

type Rgb = readonly [number, number, number]

const SETTINGS: Settings = clean(small.settings)
const POSE = pose(SETTINGS)
const WHITE: Rgb = [255, 255, 255]
const rgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb

/** The look's colours along the word, from its left (0) to its right (1), at its stops. */
function colourAt(t: number): Rgb {
  const stops = SETTINGS.stops.map(s => s / 100)
  const cols = SETTINGS.colors.map(rgb)
  if (t <= stops[0]!) return cols[0]!
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i]!) {
      const k = (t - stops[i - 1]!) / Math.max(1e-6, stops[i]! - stops[i - 1]!)
      return cols[i - 1]!.map((v, j) => Math.round(v + (cols[i]![j]! - v) * k)) as unknown as Rgb
    }
  }
  return cols.at(-1)!
}

/** Whether a point is inside a letter: its outlines, even-odd, so the counters of b and g stay open. */
function inside(polys: readonly (readonly number[][])[], x: number, y: number) {
  let hit = false
  for (const poly of polys) {
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!
      if (yi! > y !== yj! > y && x < ((xj! - xi!) * (y - yi!)) / (yj! - yi!) + xi!) hit = !hit
    }
  }
  return hit
}

export interface Cell {
  readonly ch: string
  readonly fg: Rgb
}

// Each echo sits at least this many dots behind the one in front, so its outline shows as a line of its own: at a
// dozen rows the look's own step is under a dot, and its echoes would merge into one band.
const SPACING = 2
const LAST = Math.max(...POSE.counts) - 1
const [DX, DY] = POSE.dir as [number, number]
const FRONT = layout(POSE, { ...still(), E: [0, 0, 0, 0] }).box

/** How many columns and rows the logo takes at `rows` rows high: its front word, and room for its echoes. */
export function sizeAt(rows: number) {
  const reach = LAST * SPACING
  const scale = (rows * 4 - Math.abs(DY) * reach) / (FRONT.y1 - FRONT.y0)
  const step = Math.max(SPACING, POSE.steps[0]! * scale)
  return { cols: Math.ceil(((FRONT.x1 - FRONT.x0) * scale + Math.abs(DX) * reach) / 2), rows, scale, step }
}

/** The logo `rows` high, as rows of cells. `echo` is how far each letter's echoes are out, 0 to 1. */
export function logo(rows: number, echo: readonly number[] = [1, 1, 1, 1]): (Cell | undefined)[][] {
  const { cols, scale, step } = sizeAt(rows)
  // Echoes going left or up push the front word right or down, to keep them on the grid.
  const ox = DX < 0 ? -DX * LAST * step : 0
  const oy = DY < 0 ? -DY * LAST * step : 0
  const w = cols * 2
  const h = rows * 4
  // Per dot: undefined is ground, else the colour drawn there.
  const dots: (Rgb | undefined)[] = Array.from({ length: w * h })
  const word = layout(POSE, { ...still(), E: [0, 0, 0, 0] })

  /** Lays one layer of one letter, `u` echoes back: an echo clears what is behind its shape and draws its outline;
   * the front fills. */
  const lay = (k: number, u: number, front: boolean) => {
    const m = word.letters[k]!.matrix(0)
    const sx = ox + DX * u * step, sy = oy + DY * u * step
    const polys = GLYPHS[k]!.subs.map(sub => sub.map(p => [(m[0]! * p[0]! + m[2]! * p[1]! + m[4]! - FRONT.x0) * scale + sx, (m[1]! * p[0]! + m[3]! * p[1]! + m[5]! - FRONT.y0) * scale + sy]))
    const xs = polys.flat().map(p => p[0]!)
    const ys = polys.flat().map(p => p[1]!)
    const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 1), x1 = Math.min(w - 1, Math.ceil(Math.max(...xs)) + 1)
    const y0 = Math.max(0, Math.floor(Math.min(...ys)) - 1), y1 = Math.min(h - 1, Math.ceil(Math.max(...ys)) + 1)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const cx = x + 0.5, cy = y + 0.5
        if (!inside(polys, cx, cy)) {
          // The front's counters (the holes of b and g) show the ground, as the drawn logo does, not the echoes behind.
          if (front && inside(polys.slice(0, 1), cx, cy)) dots[y * w + x] = undefined
          continue
        }
        // An outline dot is inside the shape with a neighbour outside it.
        const edge = !inside(polys, cx - 1, cy) || !inside(polys, cx + 1, cy) || !inside(polys, cx, cy - 1) || !inside(polys, cx, cy + 1)
        dots[y * w + x] = front ? WHITE : edge ? colourAt(x / w) : undefined
      }
    }
  }

  // Every letter's echoes, the farthest first, each letter's out as far as `echo` says; then the front word, over all.
  for (let i = LAST; i >= 1; i--) for (let k = 0; k < 4; k++) if (echo[k]! * LAST >= i - 0.5) lay(k, Math.min(i, echo[k]! * LAST), false)
  for (let k = 0; k < 4; k++) lay(k, 0, true)

  // Braille: dots 1–8 at these bits, by column and row within the cell.
  const BITS = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]]
  const out: (Cell | undefined)[][] = []
  for (let row = 0; row < rows; row++) {
    const line: (Cell | undefined)[] = []
    for (let col = 0; col < cols; col++) {
      // A cell holds one colour. Where the front and an echo share one, only the front's dots are drawn: white echo
      // dots would read as a smudge on the letter's edge.
      let front = 0
      let back = 0
      let fg: Rgb | undefined
      for (let dy = 0; dy < 4; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const dot = dots[(row * 4 + dy) * w + col * 2 + dx]
          if (dot === WHITE) front |= BITS[dy]![dx]!
          else if (dot) {
            back |= BITS[dy]![dx]!
            fg ??= dot
          }
        }
      }
      const bits = front || back
      line.push(bits ? { ch: String.fromCodePoint(0x2800 + bits), fg: front ? WHITE : fg! } : undefined)
    }
    out.push(line)
  }
  return out
}
