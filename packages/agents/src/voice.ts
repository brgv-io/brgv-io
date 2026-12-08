/* How the six sound: which voice each one has, and which expression it makes when something happens to it. They do not
   speak lines: they make sounds, as a face makes faces. The voices and the expressions are @brgv/voice: a voice is
   data under its name there (voices.json), configured in swatch; an expression is a short gesture that the voice makes
   its own (express). Who each one is, and why it sounds the way it does, is in ../CHARACTERS.md. */
import { VOICES, type Expression, type Voice } from '@brgv/voice'

/** The name of each agent's voice in @brgv/voice, by its id. Each has one made for it, under its own name. */
export const SPEAKS: Readonly<Record<string, string>> = { bali: 'bali', kino: 'kino', zaza: 'zaza', oru: 'oru', mira: 'mira', lola: 'lola' }

/** The voice the agent `id` makes its sounds in; none if it has no voice or its voice is not there. */
export const voiceOf = (id: string): Voice | undefined => VOICES[SPEAKS[id] ?? '']

/** Something that happens to an agent as it lives (./life.ts): it notices the pointer, greets it with a hop, loses
 * interest and drifts off, or hops because it cannot sit still. */
export type Moment = 'notice' | 'greet' | 'drift' | 'hop'

/** The sound an agent makes when something happens: an expression, and how often it bothers, 0 to 1. */
export interface Call { expression: Expression; odds: number }

/** Each agent's sounds, by its id and the moment. A moment left out passes in silence. */
export const CALLS: Readonly<Record<string, Partial<Record<Moment, Call>>>> = {
  bali: { notice: { expression: 'happy', odds: 0.5 } },
  kino: { greet: { expression: 'excited', odds: 1 }, notice: { expression: 'hello', odds: 0.5 }, hop: { expression: 'happy', odds: 0.35 } },
  zaza: { notice: { expression: 'curious', odds: 0.7 }, drift: { expression: 'surprised', odds: 0.4 } },
  oru: { notice: { expression: 'curious', odds: 0.5 } },
  mira: { notice: { expression: 'curious', odds: 0.5 } },
  lola: { notice: { expression: 'hello', odds: 0.7 }, drift: { expression: 'laugh', odds: 0.4 } },
}
