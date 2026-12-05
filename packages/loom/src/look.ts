import { LIGHT } from './light.ts'

/** What a part of a tile is made of: its colour (opaque `#rrggbb`) and how it takes the light. */
export interface Finish {
  readonly colour: string
  /** 1 is chalk-matte; lower shows a soft sheen where the sun reflects. */
  readonly roughness: number
  readonly metalness: number
}

/** A tile's whole look, worked out from its one swatch: the face, the border (its line on top and its sides), and
 * the colour the border glows when it glows. */
export interface Look {
  readonly face: Finish
  readonly edge: Finish
  /** Opaque `#rrggbb`: what the border emits at full glow, on top of how it is lit. */
  readonly glow: string
}

/** The rules a tile's look is made by. Only the swatch is chosen; everything here follows from it.
 *
 * - The face is the swatch, matte.
 * - The border is the swatch's own hue and chroma at a different lightness (OKLCH), so the tile stays one colour.
 *   It moves lighter on a dark swatch and darker on a light one, `edgeStep` at least, further if needed.
 * - The border must stand `minContrast` apart from the face as lit (each colour's luminance plus the sheen every
 *   face keeps), the WCAG ratio, so a black tile shows its border as clearly as a white or blue one.
 * - The border is satin, the face matte: even where the two colours come close, the border catches the sun
 *   differently, so the tile reads as a face set in a frame. No part is metal.
 * - The light is never raised to make a dark swatch show (that turned a black tile gray): black stays black, and
 *   the border is what shows it.
 * - A border glows in the swatch's own hue made light (OKLCH lightness `glowLightness`, or the swatch's own if
 *   lighter, with as much chroma as sRGB allows), whatever the swatch: a black tile glows near white, a blue one light blue. Only the border glows, never
 *   the face, and how much is an intensity from 0 to 1, set by the element or by a platform's active state. */
export const LOOK = {
  edgeStep: 0.12,
  minContrast: 1.5,
  /** At or below this OKLCH lightness a swatch counts as dark, and its border is lighter. */
  darkBelow: 0.5,
  face: { roughness: 1, metalness: 0 },
  edge: { roughness: 0.55, metalness: 0 },
  glowLightness: 0.86,
} as const

type Rgb = readonly [number, number, number]

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function fromHex(hex: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) throw new Error(`A swatch is an opaque #rrggbb colour, not "${hex}".`)
  const n = parseInt(m[1], 16)
  return [toLinear((n >> 16) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)]
}

function toHex(rgb: Rgb): string {
  return '#' + rgb.map(c => Math.round(Math.min(1, Math.max(0, toGamma(c))) * 255).toString(16).padStart(2, '0')).join('')
}

/** Linear sRGB to OKLCH: lightness 0 to 1, chroma, hue in radians. */
function toOklch([r, g, b]: Rgb): Rgb {
  const [l, m, s] = [
    0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
    0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
    0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
  ].map(Math.cbrt)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(a, B), Math.atan2(B, a)]
}

function fromOklch([L, C, h]: Rgb): Rgb {
  const a = C * Math.cos(h)
  const b = C * Math.sin(h)
  const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map(v => v ** 3)
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const inGamut = (rgb: Rgb) => rgb.every(c => c >= -1e-6 && c <= 1 + 1e-6)

/** The colour at this OKLCH lightness, keeping the hue and as much of the chroma as sRGB can show. */
function atLightness([, C, h]: Rgb, L: number): Rgb {
  let lo = 0
  let hi = C
  if (inGamut(fromOklch([L, C, h]))) return fromOklch([L, C, h])
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (inGamut(fromOklch([L, mid, h]))) lo = mid
    else hi = mid
  }
  return fromOklch([L, lo, h])
}

/** How bright a matte part of this colour looks under the world's light: its luminance plus the sheen every face keeps. */
export function litLuminance(hex: string): number {
  const [r, g, b] = fromHex(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b + LIGHT.specularFloor
}

/** The WCAG contrast ratio of two colours as lit: 1 (the same) to 21. */
export function litContrast(a: string, b: string): number {
  const [x, y] = [litLuminance(a), litLuminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** A tile's look from its swatch, by the rules in `LOOK`. */
export function lookOf(swatch: string): Look {
  const face = fromHex(swatch)
  const lch = toOklch(face)
  const lighter = lch[0] <= LOOK.darkBelow
  const faceHex = toHex(face)
  let edge = faceHex
  for (let step = LOOK.edgeStep; step <= 1; step += 0.01) {
    const L = Math.min(1, Math.max(0, lch[0] + (lighter ? step : -step)))
    edge = toHex(atLightness(lch, L))
    if (litContrast(faceHex, edge) >= LOOK.minContrast || L === 0 || L === 1) break
  }
  return { face: { colour: faceHex, ...LOOK.face }, edge: { colour: edge, ...LOOK.edge }, glow: toHex(atLightness(lch, Math.max(LOOK.glowLightness, lch[0]))) }
}
