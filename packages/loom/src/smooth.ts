import type { Rate } from './path.ts'

/** A value held along a stretch `long` metres long. */
export interface Held {
  readonly long: number
  readonly value: number
}

/** The share of a raised-cosine (Hann) window `width` metres wide that lies before `x`, measured from its centre:
 * 0 before the window, 1 after it, rising between in a smooth S. */
export function windowBefore(x: number, width: number): number {
  if (!(width > 0)) return x < 0 ? 0 : 1
  const u = Math.min(Math.max(x / width + 0.5, 0), 1)
  return u - Math.sin(2 * Math.PI * u) / (2 * Math.PI)
}

/** The weight of a raised-cosine window `width` metres wide at `x` from its centre, per metre. It weighs 1 in all. */
const windowAt = (x: number, width: number) => (Math.abs(x) >= width / 2 ? 0 : (1 + Math.cos((2 * Math.PI * x) / width)) / width)

/** Values held one stretch after another from 0, averaged round each point through a raised-cosine window `width`
 * metres wide. A step between two values becomes a smooth S whose slope and the slope's slope are continuous, so
 * there are no corners. The window weighs 1 in all, so the total along the stretches is kept. Beyond the ends the
 * first and last stretches that have a length carry on. With no width the values step. */
export function smoothed(held: readonly Held[], width: number): Rate {
  const starts: number[] = []
  let at = 0
  for (const h of held) {
    starts.push(at)
    at += h.long
  }
  const length = at
  const moving = held.filter(h => h.long > 0)
  const [before, after] = [moving[0]?.value ?? 0, moving[moving.length - 1]?.value ?? 0]
  if (!(width > 0)) {
    return s => {
      const i = held.findIndex((h, k) => h.long > 0 && s < starts[k] + h.long)
      return s < 0 ? before : i < 0 ? after : held[i].value
    }
  }
  return s => {
    let sum = before * windowBefore(-s, width) + after * (1 - windowBefore(length - s, width))
    for (let i = 0; i < held.length; i++) {
      if (!held[i].long || !held[i].value) continue
      sum += held[i].value * (windowBefore(starts[i] + held[i].long - s, width) - windowBefore(starts[i] - s, width))
    }
    return sum
  }
}

/** Values held one stretch after another from 0, each change between two stretches eased by its own raised-cosine
 * window centred where they meet: `widths[i]` metres wide where stretch `i` begins. Each window is symmetric about
 * its joint, so the total along the stretches is kept. Open, the first and last values carry on beyond the ends and
 * `widths[0]` is not used; closed, `widths[0]` eases where the last stretch meets the first, and the rate wraps round
 * every `length` metres. A joint with no width steps. */
export function eased(held: readonly Held[], widths: readonly number[], closed = false): Rate {
  const starts: number[] = []
  let at = 0
  for (const h of held) {
    starts.push(at)
    at += h.long
  }
  const length = at
  const n = held.length
  if (!n) return () => 0
  if (!closed) {
    return s => {
      let sum = held[0].value
      for (let i = 1; i < n; i++) if (held[i].value !== held[i - 1].value) sum += (held[i].value - held[i - 1].value) * windowBefore(s - starts[i], widths[i] ?? 0)
      return sum
    }
  }
  return s => {
    let sum = 0
    for (let i = 0; i < n; i++) {
      if (!held[i].value) continue
      const [from, to] = [widths[i] ?? 0, widths[(i + 1) % n] ?? 0]
      for (const k of [-1, 0, 1]) sum += held[i].value * (windowBefore(s - starts[i] - k * length, from) - windowBefore(s - starts[i] - held[i].long - k * length, to))
    }
    return sum
  }
}

/** The average of `rate` from `from` to `to`, weighed by a raised-cosine window over that stretch, so it changes
 * smoothly as the stretch moves. Sampled about every `step` metres. */
export function windowed(rate: Rate, from: number, to: number, step = 0.5): number {
  const width = to - from
  if (!(width > 0)) return rate(from)
  const n = Math.max(8, Math.ceil(width / step))
  const centre = (from + to) / 2
  let [sum, weight] = [0, 0]
  for (let k = 0; k < n; k++) {
    const x = from + ((k + 0.5) / n) * width
    const w = windowAt(x - centre, width)
    sum += w * rate(x)
    weight += w
  }
  return sum / weight
}
