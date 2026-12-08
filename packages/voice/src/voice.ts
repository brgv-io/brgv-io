/* What a voice is, and what an utterance is: the notes a voice plays, each a syllable with its pitch, its vowel, how
   it opens and how it ends. ./express.ts makes an utterance of an expression; ./speak.ts plays one.
   How it is said is the speaker's `Voice`, and how it feels is a `Mood` that bends the voice as far as that voice lets
   it. The voices themselves are data, each under its name in ../voices.json (./voices.ts reads them and says how far
   each setting goes); whoever makes a sound picks one.
   Pure: no sound is made here. */

export interface Voice {
  /** Its pitch, Hz: the note it speaks round. */
  pitch: number
  /** How wide its pitch moves, semitones either way: 0 a drone. With `moved`, how far an expression's pitch moves. */
  range: number
  /** How far every note slides while it sounds, semitones: up above 0, a chirp; down below, a sigh. */
  bend: number
  /** Syllables a second. */
  rate: number
  /** How much of each syllable's time is sound, the rest the gap before the next: 1 runs them together. */
  hold: number
  /** How softly a sound ends: 0 cut off, 1 dying away after it as the mouth closes. */
  tail: number
  /** How fast its overtones fade: 1 a buzz, 2 soft as a whistle. */
  soft: number
  /** How much of every second overtone is missing: 0 full, 1 hollow as a pipe. */
  hollow: number
  /** How its mouth is shaped: 1 as written, less is darker and rounder, every vowel nearer an "o". */
  bright: number
  /** How small its mouth is: 1 a large one, more is smaller, every vowel higher. */
  mouth: number
  /** How much of it comes through its nose: 0 none, 1 a honk. */
  nose: number
  /** How much breath is in it, 0 none. */
  breath: number
  /** How far its pitch wavers as it holds a note, semitones either way, and how many times a second. */
  vibrato: number
  vibratoRate: number
  /** How much a mood shows in it: 0 not at all, 1 fully, more than 1 it cannot hide a thing. */
  moved: number
  /** How loud, 0 to 1. */
  loud: number
  /** How far its head nods on each syllable, degrees. */
  nod: number
}

/** How a sound is meant. Plain is the voice as it is. */
export const MOODS = ['plain', 'pleased', 'excited', 'curious', 'unsure', 'sorry'] as const
export type Mood = (typeof MOODS)[number]

/** What each mood does to a voice that shows it fully: pitch and bend in semitones added, breath added, the rest
 * multiplied. */
const BENT: Record<Mood, { pitch: number; range: number; rate: number; bend: number; loud: number; breath: number; tail: number }> = {
  plain: { pitch: 0, range: 1, rate: 1, bend: 0, loud: 1, breath: 0, tail: 1 },
  // Higher and wider, each syllable turning up a little.
  pleased: { pitch: 2, range: 1.3, rate: 1.05, bend: 0.6, loud: 1.05, breath: 0, tail: 1 },
  // Higher still, faster and louder, its sounds cut short.
  excited: { pitch: 4, range: 1.6, rate: 1.25, bend: 1, loud: 1.15, breath: 0, tail: 0.6 },
  // Turned up at the ends.
  curious: { pitch: 1.5, range: 1.2, rate: 1, bend: 0.8, loud: 1, breath: 0.05, tail: 1.2 },
  // Slower, quieter, more breath, and its sounds trail off.
  unsure: { pitch: 0.5, range: 0.8, rate: 0.85, bend: 0.2, loud: 0.8, breath: 0.15, tail: 1.5 },
  // Lower, slower, flatter, falling away, every sound let go slowly.
  sorry: { pitch: -2.5, range: 0.6, rate: 0.8, bend: -0.6, loud: 0.75, breath: 0.1, tail: 1.6 },
}

/** `voice` as it is in `mood`: bent as far as the voice lets a mood show. */
export function inMood(voice: Voice, mood: Mood): Voice {
  const b = BENT[mood], k = voice.moved
  const by = (times: number) => 1 + (times - 1) * k
  return {
    ...voice,
    pitch: semis(voice.pitch, b.pitch * k),
    range: voice.range * by(b.range),
    rate: voice.rate * by(b.rate),
    bend: voice.bend + b.bend * k,
    loud: Math.min(1, voice.loud * by(b.loud)),
    breath: Math.min(1, voice.breath + b.breath * k),
    tail: Math.min(1.5, voice.tail * by(b.tail)),
  }
}

/** How a syllable opens. A stop is a small click of breath, as of b, d, k, t; a hiss is breath before the voice, as
 * of f, s, h; a hum starts with the mouth shut, as of m, n; a glide slides into its vowel, as of l, r, w. */
export type Onset = 'none' | 'stop' | 'hiss' | 'hum' | 'glide'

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
  /** The two formants its mouth opens from: the vowel's own, but after a hum or a glide. */
  g1: number
  g2: number
  /** How it opens, and how much of its time that takes, ms: all of it for a syllable that is only breath. */
  onset: Onset
  lead: number
  /** How loud, 0 to 1. */
  gain: number
  /** How long its sound takes to die away after it, ms, as the mouth closes. It runs into the gap, and under the start
   * of what comes next. */
  tail: number
}

/** What an utterance says, and when: for a caption that follows the sound. */
export interface Said {
  text: string
  at: number
  ms: number
}

export interface Utterance {
  readonly text: string
  readonly syllables: readonly Syllable[]
  readonly words: readonly Said[]
  /** How long it all is, ms, to the end of its last syllable. That syllable's `tail` dies away after it. */
  readonly total: number
}

/** Each vowel's two formants, Hz, as a deep voice has them; `m` is a mouth kept shut, a hum. */
export const VOWELS: Record<string, [number, number]> = {
  a: [700, 1100], e: [480, 1700], i: [300, 2050], o: [430, 820], u: [330, 720], y: [320, 1900], m: [250, 1100],
}
/** Where a mouth is as a glide begins: dark, as for l, r and w. */
export const DARK: [number, number] = [330, 950]
/** How long each opening takes, ms, at most. */
export const LEAD: Record<Onset, number> = { none: 0, stop: 0, hiss: 60, hum: 55, glide: 50 }
/** How long a sound takes to die away in a voice whose sounds end as softly as they can, ms. */
export const TAIL = 220

export const semis = (hz: number, by: number) => hz * 2 ** (by / 12)

/** How far into a syllable the utterance is at `t` ms, 0 between them, rising to 1 in the middle of one: what a nod follows. */
export function mouthAt(u: Utterance, t: number): number {
  for (const s of u.syllables) if (t >= s.at && t < s.at + s.ms) return Math.sin((Math.PI * (t - s.at)) / s.ms)
  return 0
}
