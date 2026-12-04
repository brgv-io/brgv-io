import { colours, type Colour } from './tokens.ts'

/** The colour of a role as an opaque `#rrggbb` the 3D engine can read. Translucent colours are shown as they look
 * on the background. Throws on a role the design system does not have. */
export function colourOf(role: string): string {
  if (!Object.hasOwn(colours, role)) throw new Error(`No colour for the role "${role}".`)
  return toHex((colours as Record<string, Colour>)[role].value)
}

export function toHex(value: string): string {
  const [r, g, b, alpha] = toRgba(value)
  const [br, bg, bb] = toRgba(colours.background.value)
  const over = (c: number, under: number) => Math.round((c * alpha + under * (1 - alpha)) * 255)
  return '#' + [over(r, br), over(g, bg), over(b, bb)].map(c => c.toString(16).padStart(2, '0')).join('')
}

/** sRGB channels and alpha, each 0 to 1, from `#rrggbb` or `oklch(L C H / A)`. */
function toRgba(value: string): [number, number, number, number] {
  const hex = /^#([0-9a-f]{6})$/i.exec(value)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1]
  }
  const oklch = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)(%?))?\s*\)$/.exec(value)
  if (!oklch) throw new Error(`Cannot read the colour "${value}".`)
  const [l, chroma, hue] = oklch.slice(1, 4).map(Number)
  const alpha = oklch[4] === undefined ? 1 : Number(oklch[4]) / (oklch[5] ? 100 : 1)
  const a = chroma * Math.cos((hue * Math.PI) / 180)
  const b = chroma * Math.sin((hue * Math.PI) / 180)
  const lms = [
    l + 0.3963377774 * a + 0.2158037573 * b,
    l - 0.1055613458 * a - 0.0638541728 * b,
    l - 0.0894841775 * a - 1.291485548 * b,
  ].map(v => v ** 3)
  const linear = [
    4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
    -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
    -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
  ]
  const encode = (v: number) => Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
  return [encode(linear[0]), encode(linear[1]), encode(linear[2]), alpha]
}
