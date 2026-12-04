/** A measure for a sentence: whole above 10, otherwise to one decimal place, with no trailing ".0". */
export function say(n: number): string {
  const rounded = Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10
  return String(Object.is(rounded, -0) ? 0 : rounded)
}

/** Radians as whole degrees. */
export const degrees = (radians: number) => Math.round((radians * 180) / Math.PI)

/** "a" or "an" before a measure, as it is spoken: an 8 m radius, an 11 m radius. */
export const aOr = (said: string) => (/^(8|11(\.|$)|18(\.|$))/.test(said) ? 'an' : 'a')
