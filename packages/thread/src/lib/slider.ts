/** The slider's arithmetic, apart from React so it can be tested. */

/** Most steps that still get a dot each; past this the dots would crowd into a line. */
export const MOST_DOTS = 20

/** How many steps the slider has, when it has few enough to mark with dots and to glide between; otherwise 0. */
export function stops(min: number, max: number, step: number): number {
  if (!(step > 0) || !(max > min)) return 0
  const n = (max - min) / step
  const whole = Math.round(n)
  return Math.abs(n - whole) < 1e-6 && whole >= 2 && whole <= MOST_DOTS ? whole : 0
}

/** Where the fill starts and ends, as fractions of the way along: from the lower thumb (0 with one thumb) to the higher. */
export function span(values: readonly number[], min: number, max: number): [number, number] {
  const at = (v: number) => (max > min ? Math.min(1, Math.max(0, (v - min) / (max - min))) : 0)
  const ends = values.map(at)
  if (ends.length < 2) return [0, ends[0] ?? 0]
  return [Math.min(...ends), Math.max(...ends)]
}
