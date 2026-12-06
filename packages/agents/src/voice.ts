/* An agent's voice, procedural: not words, noises shaped like them. A line of text is turned into syllables, one for
   each syllable of each word, each with a pitch, a length and a vowel taken from the word's own letters, so the same
   line always sounds the same and a longer word sounds longer. How it is said is the agent's `Voice`: how deep, how
   much its pitch moves, how fast, how a sentence ends. Pure: no sound is made here (./speak.ts plays an utterance).
   A first trial (2026-12-06), for Oru only; the others have no voice yet. */

export interface Voice {
  /** Its pitch, Hz: the note it speaks round. */
  pitch: number
  /** How far its pitch moves from syllable to syllable, semitones either way: 0 a drone. */
  range: number
  /** How far its pitch has fallen by the end of a sentence, semitones. */
  fall: number
  /** How much further the last syllable of a sentence drops, semitones: the full stop. */
  drop: number
  /** How far a question's last syllable rises instead, semitones. */
  rise: number
  /** Syllables a second. */
  rate: number
  /** How much of each syllable's time is sound, the rest the gap before the next: 1 runs them together. */
  hold: number
  /** The pause after a comma, and after a sentence, ms. */
  comma: number
  stop: number
  /** How its mouth is shaped: 1 as written, less is darker and rounder, every vowel nearer an "o". */
  bright: number
  /** How much breath is in it, 0 none. */
  breath: number
  /** How loud, 0 to 1. */
  loud: number
  /** How far its head nods on each syllable, degrees. */
  nod: number
}

/** One syllable of an utterance. */
export interface Syllable {
  /** When it starts, ms in, and how long it sounds. */
  at: number
  ms: number
  /** Its pitch as it starts and as it ends, Hz. */
  from: number
  to: number
  /** Its vowel's two formants, Hz. */
  f1: number
  f2: number
  /** Whether it opens with a hard consonant: a small click of breath. */
  hard: boolean
  /** How loud, 0 to 1. */
  gain: number
}

export interface Utterance {
  readonly text: string
  readonly syllables: readonly Syllable[]
  /** How long it all is, ms. */
  readonly total: number
}

/** Each vowel's two formants, Hz, as a deep voice has them. */
const VOWELS: Record<string, [number, number]> = {
  a: [700, 1100], e: [480, 1700], i: [300, 2050], o: [430, 820], u: [330, 720], y: [320, 1900],
}
const ROUND = VOWELS.o
const HARD = /[bcdgkpqtx]/

const semis = (hz: number, by: number) => hz * 2 ** (by / 12)

/** A number from 0 to 1 that is always the same for the same text and place. */
function chance(text: string, k: number) {
  let h = 2166136261 ^ k
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  h ^= h >>> 13
  h = Math.imul(h, 0x5bd1e995)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}

/** A word's syllables: each run of vowels is one, with the letter before it. A word with none, such as a number, is one or two. */
function syllablesOf(word: string): { vowel: string; hard: boolean }[] {
  const w = word.toLowerCase()
  const found = [...w.matchAll(/[aeiouy]+/g)]
  // A silent e at the end is no syllable of its own, but for the -le of "remarkable".
  const runs = found.filter((m, i) => !(i > 0 && i === found.length - 1 && m[0] === 'e' && m.index + 1 === w.length && !/[^aeiouy]le$/.test(w))
    // Nor is the e of a final -ed, but after t or d ("filed", not "wanted").
    && !(i > 0 && i === found.length - 1 && m[0] === 'e' && /[^td]ed$/.test(w) && m.index + 2 === w.length))
  if (!runs.length) return Array.from({ length: Math.min(2, Math.max(1, Math.ceil(w.length / 2))) }, (_, i) => ({ vowel: 'o', hard: i === 0 }))
  return runs.map(m => ({ vowel: m[0][0], hard: HARD.test(w[m.index - 1] ?? '') }))
}

/** `text` as `voice` says it. */
export function utter(text: string, voice: Voice): Utterance {
  const beat = 1000 / voice.rate
  const syllables: Syllable[] = []
  let at = 0
  // A sentence at a time: its pitch falls from its start to its end, and its last syllable says how it ends.
  for (const sentence of text.match(/[^.!?]+[.!?]*/g) ?? []) {
    const asks = sentence.trim().endsWith('?')
    const parts = sentence.split(/([,;:—–])/)
    const words: ({ pause: true } | { pause: false; word: string })[] = []
    for (const part of parts) {
      if (/^[,;:—–]$/.test(part)) words.push({ pause: true })
      else for (const word of part.match(/[\p{L}\p{N}']+/gu) ?? []) words.push({ pause: false, word })
    }
    const count = words.reduce<number>((n, w) => n + (w.pause ? 0 : syllablesOf(w.word).length), 0)
    let said = 0
    for (const w of words) {
      if (w.pause) {
        at += voice.comma
        continue
      }
      syllablesOf(w.word).forEach((s, i, all) => {
        const last = ++said === count
        const along = count > 1 ? (said - 1) / (count - 1) : 1
        const moved = (chance(text, syllables.length) * 2 - 1) * voice.range
        const from = semis(voice.pitch, moved - voice.fall * along)
        const to = last ? semis(from, asks ? voice.rise : -voice.drop) : semis(from, -0.4)
        const [f1, f2] = VOWELS[s.vowel] ?? ROUND
        // A word's first syllable is a little longer and louder; a sentence's last is held.
        const ms = beat * (last ? 1.7 : i === 0 && all.length > 1 ? 1.15 : 1)
        syllables.push({
          at, ms: ms * voice.hold, from, to,
          f1: ROUND[0] + (f1 - ROUND[0]) * voice.bright, f2: ROUND[1] + (f2 - ROUND[1]) * voice.bright,
          hard: s.hard, gain: voice.loud * (i === 0 ? 1 : 0.85),
        })
        at += ms
      })
      at += beat * 0.25
    }
    at += voice.stop
  }
  const end = syllables.at(-1)
  return { text, syllables, total: end ? end.at + end.ms : 0 }
}

/** How far into a syllable the utterance is at `t` ms, 0 between them, rising to 1 in the middle of one: what a nod follows. */
export function mouthAt(u: Utterance, t: number): number {
  for (const s of u.syllables) if (t >= s.at && t < s.at + s.ms) return Math.sin((Math.PI * (t - s.at)) / s.ms)
  return 0
}

/** Each agent's voice, by its id. Only Oru has one yet. */
export const VOICES: Readonly<Record<string, Voice>> = {
  // Very deep, almost a drone, unhurried and exact; every sentence ends by dropping, a question barely rises. Its
  // head hardly moves as it speaks. (The user's direction, 2026-12-06: a very deep voice, serious, dry.)
  oru: { pitch: 78, range: 0.8, fall: 2.5, drop: 4, rise: 1, rate: 4.6, hold: 0.82, comma: 220, stop: 420, bright: 0.55, breath: 0.12, loud: 0.8, nod: 2.5 },
}

/** Things each agent says, to try its voice on. Oru's are dry. */
export const LINES: Readonly<Record<string, readonly string[]>> = {
  oru: [
    'I have that. From the twelfth.',
    'Filed. Under things you will ask for again.',
    'I am delighted. This is my delighted face.',
    'You moved the pointer. Remarkable.',
  ],
}
