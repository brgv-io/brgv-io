import type { ColourName } from "./properties.ts"
import type { SphereMotion } from "./sphere-motion.ts"

/**
 * The agent's colours by name, as CSS (Motion.md M20): what `components/agent` paints with, and what anything that paints
 * a part as the agent does uses — Orbit's preview of an upload. Flat, every one (2026-09-16).
 *
 * `paint` is its body's colour; `shade` the same mixed toward black by its shade, its dark side; `deep` the paint most
 * of the way to black; `ink` the eyes' default colour, drawn for each paint to stand out on it; `light` the
 * page's white.
 */

/**
 * The paints a body can be (Orbit.md C10, C20): the two accents, and the agent's own (No Origins' `--agent-*` colours, written out here so the package stands alone), each with its ink, round the wheel from pink to blue, each standing out from the page in both themes.
 */
export const AGENT_PAINTS = [
  { value: "lime", label: "Lime", fill: "oklch(0.896 0.196 119.552)", ink: "oklch(0.145 0 0)" },
  { value: "violet", label: "Violet", fill: "oklch(0.619 0.208 294.842)", ink: "oklch(0.985 0 0)" },
  { value: "pink", label: "Pink", fill: "oklch(0.8 0.13 355)", ink: "oklch(0.145 0 0)" },
  { value: "red", label: "Red", fill: "oklch(0.642 0.207 27)", ink: "oklch(0.145 0 0)" },
  { value: "orange", label: "Orange", fill: "oklch(0.649 0.167 50)", ink: "oklch(0.145 0 0)" },
  { value: "gold", label: "Gold", fill: "oklch(0.64 0.131 75)", ink: "oklch(0.145 0 0)" },
  { value: "green", label: "Green", fill: "oklch(0.603 0.133 150)", ink: "oklch(0.145 0 0)" },
  { value: "teal", label: "Teal", fill: "oklch(0.606 0.094 190)", ink: "oklch(0.145 0 0)" },
  { value: "blue", label: "Blue", fill: "oklch(0.74 0.13 245)", ink: "oklch(0.145 0 0)" },
] as const

export type AgentPaint = (typeof AGENT_PAINTS)[number]["value"]
export const isAgentPaint = (p: unknown): p is AgentPaint => AGENT_PAINTS.some((each) => each.value === p)

/**
 * The paints that went (C20) and the one each is read as now: the nearest of the new, so a look saved in one — a draft,
 * or a version, frozen with the name — keeps its colour's place on the wheel rather than falling to the default.
 */
export const RENAMED_PAINTS: Readonly<Record<string, AgentPaint>> = { peach: "orange", yellow: "gold", grey: "teal" }

/** `p` as a paint this version knows: one of `AGENT_PAINTS`, a renamed one as what it is now, else nothing. */
export const agentPaintOf = (p: unknown): AgentPaint | undefined => {
  const now = typeof p === "string" ? (RENAMED_PAINTS[p] ?? p) : p
  return isAgentPaint(now) ? now : undefined
}

/** A paint's colour and its ink, as CSS; lime's for a paint this version does not know. */
export const paintCss = (paint: string) => AGENT_PAINTS.find((each) => each.value === paint) ?? AGENT_PAINTS[0]

export function agentColours(look: Pick<SphereMotion, "paint" | "shade">): Record<ColourName, string> {
  const { fill: body, ink } = paintCss(look.paint)
  return {
    paint: body,
    shade: toneCss(body, -1, look.shade),
    deep: `color-mix(in oklch, ${body}, black 80%)`,
    ink,
    light: "oklch(0.985 0 0)",
    lime: "oklch(0.896 0.196 119.552)",
    violet: "oklch(0.619 0.208 294.842)",
  }
}

/**
 * The agent's colours as its eyes are drawn in them (Orbit.md C16): its colours, but for `ink` with a pupil or a
 * catchlight, which is `deep`. Ink is the eyes' default — the paint's ink on a solid eye, `deep` for a pupil on a light
 * eye and for an eye under a catchlight — so a look saved before the eyes had a colour of their own draws as it did,
 * and a pupil in ink never vanishes into the light eye it is on.
 */
export function eyeColours(look: Pick<SphereMotion, "paint" | "shade" | "pupils">): Record<ColourName, string> {
  const colours = agentColours(look)
  return look.pupils === "dot" || look.pupils === "shine" ? { ...colours, ink: colours.deep } : colours
}

/**
 * `colour` in a face's tone (`./agent-shape`): as it is at 0; toward black below it, −1 as far as its shade takes the
 * dark side; toward white above it, as far again. Flat: one colour a face.
 */
export function toneCss(colour: string, tone: number, shade: number): string {
  const amount = Math.round(Math.abs(tone) * shade * 100)
  if (!amount) return colour
  return `color-mix(in oklch, ${colour}, ${tone < 0 ? "black" : "white"} ${amount}%)`
}

/** A drawing's colour as CSS: one of the agent's by name, a `#rrggbb` as it is, and anything else none. */
export function colourCss(colour: string | undefined, colours: Record<ColourName, string>): string {
  if (!colour) return "none"
  if (colour in colours) return colours[colour as ColourName]
  return /^#[0-9a-f]{6}$/i.test(colour) ? colour : "none"
}
