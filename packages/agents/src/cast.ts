/* The six agents: who each one is, and the look each one was published with in Orbit. From No Origins' Agents.md
   (2026-10-08) and the portfolio's copy of their looks (apps/portfolio/src/content/agents.ts, every look version
   published 2026-10-01), so they draw here as they did on the portfolio.
   Oru's three words are the user's of 2026-12-06: a very deep voice, serious and funny because of it, intelligent and
   efficient; deadpan like Captain Holt, with body language like WALL-E. Lola's are the user's of the same day: a
   Shin-chan sort of personality.
   Who each one is, in full, is ../CHARACTERS.md: a character is decided there, and this follows it. */
import { checkCharacter, type CharacterLook } from './agent-body.ts'
import LOOKS from './looks.json' with { type: 'json' }

export interface CastMember {
  /** Its key: lower case, its name. */
  readonly id: string
  readonly name: string
  /** What it does, in one word. */
  readonly role: string
  /** Who it is for, in a line. */
  readonly for: string
  /** Three words for its temperament. */
  readonly words: readonly [string, string, string]
  /** One thing it says. */
  readonly voice: string
  /** Its look, checked: paint, shape, material, surface and face. */
  readonly look: CharacterLook
}

const member = (m: Omit<CastMember, 'look'>): CastMember => ({ ...m, look: checkCharacter(LOOKS[m.id as keyof typeof LOOKS]) })

/** The six, in Agents.md's order. Each differs from every other in paint, shape, material, surface and face. */
export const CAST: readonly CastMember[] = [
  member({ id: 'bali', name: 'Bali', role: 'Guide', for: 'The one a visitor meets first.', words: ['calm', 'patient', 'attentive'], voice: 'Hey there. What are we doing today?' }),
  member({ id: 'kino', name: 'Kino', role: 'Maker', for: 'The one that builds: the blocks themselves.', words: ['eager', 'bold', 'happy'], voice: 'On it. Watch this.' }),
  member({ id: 'zaza', name: 'Zaza', role: 'Scout', for: 'The one that goes and finds out: search, research, the first look at anything.', words: ['quick', 'curious', 'delighted'], voice: 'Found something. Two things, actually.' }),
  member({ id: 'oru', name: 'Oru', role: 'Keeper', for: 'The one that holds things: the library, memory, what was published and when.', words: ['serious', 'dry', 'efficient'], voice: 'I have that. From the twelfth.' }),
  member({ id: 'mira', name: 'Mira', role: 'Editor', for: 'The one that reads it back: reviews, checks, the second pair of eyes. Kind, always.', words: ['thoughtful', 'honest', 'gentle'], voice: 'Nearly. One thing, then it’s good.' }),
  member({ id: 'lola', name: 'Lola', role: 'Muse', for: 'The one with ideas: the sketch before the block, the “what if”.', words: ['cheeky', 'carefree', 'shameless'], voice: 'Heyyy. What if it had legs?' }),
]

export const castMember = (id: string): CastMember | undefined => CAST.find(m => m.id === id)
