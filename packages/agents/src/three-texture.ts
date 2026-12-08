/**
 * ITS SURFACE IN 3D (2026-12-08): the marks the SVG draws on an agent (`agent-texture`, Orbit.md C15), drawn on the
 * same patches of the same solid, so the 3D body wears the SVG's own drawing — the same marks, placed by the same hand.
 *
 * - **Where a point is on its patches.** Every patch the SVG draws on (`patchesOf`) is a sheet with a map from a place
 *   on it to a point of the solid. The 3D solid is that solid, so each of its points is found on a patch by sampling
 *   the patches finely and taking the nearest sample (`surfaceOf`). A point too far from every patch — the rounds of
 *   its edges, where the SVG draws no marks either — is on none, and so are triangles that straddle two patches: marks
 *   break at an edge, as paint on a box does.
 * - **A patch that wraps round** (the sphere, a side) keeps where a point is round it as a direction, not a number,
 *   so a triangle across where it closes is not smeared; the shader turns it back into a place.
 * - **The marks are drawn once** onto one canvas, a row a patch, each as wide as its patch is for its height so a
 *   mark keeps its shape (`drawSurface`), lines stroked round, shapes filled, white on clear. The body colours them:
 *   the marks' ink, toned as the surface under them is (`three.ts`).
 */
import { marksOn, STROKE, type Mark, type Patch, type TextureLook } from "./agent-texture.ts"

/** How finely a patch is sampled to find where a point is on it, in a head's radius. */
const SAMPLE = 0.008
/** How near a sample must be for a point to be on its patch, in a head's radius. */
const ON = 0.03
/** The canvas the marks are drawn on, px across, and at most how tall. */
const WIDE = 1024
const TALL = 4096
/** At most how many patches a solid has: the uniform array of where each is on the canvas. */
export const MOST_PATCHES = 12

/**
 * Where each point of a solid (`base`, unturned) is on `patches`, four numbers a point: its patch (−1 on none), then
 * across it — for a patch that wraps, the cosine and sine of the way round, else its share across and 0 — then its
 * share up. And whether each patch wraps.
 */
export function surfaceOf(base: Float32Array, patches: Patch[]): Float32Array {
  const n = base.length / 3
  const out = new Float32Array(n * 4).fill(0)
  for (let i = 0; i < n; i++) out[i * 4] = -1
  // Every patch sampled finely, each sample filed by the cell of space it is in.
  const cell = ON
  const key = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`
  const grid = new Map<string, number[]>()
  const samples: number[] = []
  patches.slice(0, MOST_PATCHES).forEach((p, pi) => {
    const cols = Math.max(2, Math.ceil(p.w / SAMPLE))
    const rows = Math.max(2, Math.ceil(p.h / SAMPLE))
    for (let a = 0; a <= cols; a++) {
      for (let b = 0; b <= rows; b++) {
        const uv = { u: (p.w * a) / cols, v: (p.h * b) / rows }
        if (p.inside && !p.inside(uv)) continue
        const q = p.at(uv)
        const at = samples.length
        samples.push(q.x, q.y, q.z, pi, uv.u / p.w, uv.v / p.h)
        const k = key(q.x, q.y, q.z)
        const list = grid.get(k)
        if (list) list.push(at)
        else grid.set(k, [at])
      }
    }
  })
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [base[i * 3]!, base[i * 3 + 1]!, base[i * 3 + 2]!]
    const [cx, cy, cz] = [Math.floor(x / cell), Math.floor(y / cell), Math.floor(z / cell)]
    let best = ON
    let found = -1
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          for (const at of grid.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) {
            const d = Math.hypot(samples[at]! - x, samples[at + 1]! - y, samples[at + 2]! - z)
            if (d < best) [best, found] = [d, at]
          }
        }
      }
    }
    if (found < 0) continue
    const pi = samples[found + 3]!
    const [u, v] = [samples[found + 4]!, samples[found + 5]!]
    out[i * 4] = pi
    if (patches[pi]!.wrap) {
      out[i * 4 + 1] = Math.cos(2 * Math.PI * u)
      out[i * 4 + 2] = Math.sin(2 * Math.PI * u)
    } else out[i * 4 + 1] = u
    out[i * 4 + 3] = v
  }
  return out
}

/**
 * `look`'s marks on `patches`, drawn onto `canvas` a row a patch, white on clear, and where each row is: its top and
 * bottom as shares of the canvas, and whether its patch wraps (1) or not (0).
 */
export function drawSurface(canvas: HTMLCanvasElement, look: TextureLook, patches: Patch[]): [number, number, number, number][] {
  const shown = patches.slice(0, MOST_PATCHES)
  const tall = shown.map((p) => p.h / p.w)
  const wide = Math.min(WIDE, Math.floor(TALL / tall.reduce((a, b) => a + b, 0)))
  const rows = tall.map((t) => Math.max(1, Math.round(wide * t)))
  canvas.width = wide
  canvas.height = rows.reduce((a, b) => a + b, 0)
  const ctx = canvas.getContext("2d")!
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const rects: [number, number, number, number][] = []
  if (look.texture === "none") return shown.map(() => [0, 0, 0, 0])
  const stroke = STROKE[look.texture]
  const c = Math.max(0.02, look.size * 2)
  let top = 0
  shown.forEach((p, pi) => {
    const k = wide / p.w
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, top, wide, rows[pi]!)
    ctx.clip()
    ctx.setTransform(k, 0, 0, rows[pi]! / p.h, 0, top)
    ctx.fillStyle = ctx.strokeStyle = "#fff"
    ctx.lineCap = ctx.lineJoin = "round"
    ctx.lineWidth = (stroke ?? 0) * c
    const marks = marksOn(look, p.w, p.h, pi)
    // A wrapping patch's marks drawn again a turn either side, so they cross where it closes.
    for (const shift of p.wrap ? [-p.w, 0, p.w] : [0]) for (const m of marks) mark(ctx, m, shift, !!stroke)
    ctx.restore()
    rects.push([top / canvas.height, (top + rows[pi]!) / canvas.height, p.wrap ? 1 : 0, 0])
    top += rows[pi]!
  })
  return rects
}

/** One mark: a dot, a filled shape, or a line through its points, smooth unless it is `sharp`. */
function mark(ctx: CanvasRenderingContext2D, m: Mark, shift: number, lines: boolean) {
  const pts = m.pts.map((q) => ({ x: q.u + shift, y: q.v }))
  ctx.beginPath()
  if (m.kind === "dot") {
    ctx.arc(pts[0]!.x, pts[0]!.y, m.r!, 0, 2 * Math.PI)
    ctx.fill()
    return
  }
  ctx.moveTo(pts[0]!.x, pts[0]!.y)
  if (m.sharp || pts.length < 3) for (const q of pts.slice(1)) ctx.lineTo(q.x, q.y)
  else {
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i]!.x, pts[i]!.y, (pts[i]!.x + pts[i + 1]!.x) / 2, (pts[i]!.y + pts[i + 1]!.y) / 2)
    ctx.lineTo(pts[pts.length - 1]!.x, pts[pts.length - 1]!.y)
  }
  if (m.kind === "poly") {
    ctx.closePath()
    ctx.fill()
  } else if (lines) ctx.stroke()
}
