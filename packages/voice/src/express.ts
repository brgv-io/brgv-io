/* Expressions: not words, the small sounds a face makes. A hello, a laugh, a curious "hm?", a sad "aww". Each is a
   gesture: a few notes, each a vowel or a hum, with where its pitch starts and ends, how long it is, and how it opens.
   The gesture is the same for everyone; the voice it goes through makes it someone's. Its pitch, throat, mouth and nose
   are the voice's own; its pace is how fast the gesture goes; how far a voice lets a mood show is how far the gesture's
   pitch moves, so Kino's "excited" leaps and Oru's hardly lifts; how softly a voice lets a note go is how each one ends.
   An expression comes out as an utterance, so ./speak.ts plays it and a nod follows it.
   Pure: no sound is made here. */
import { DARK, LEAD, TAIL, VOWELS, inMood, semis, type Mood, type Onset, type Syllable, type Utterance, type Voice } from './voice.ts'

/** Every expression, in the order a viewer offers them. */
export const EXPRESSIONS = ['hello', 'happy', 'excited', 'curious', 'surprised', 'unsure', 'sad', 'annoyed', 'sleepy', 'laugh'] as const
export type Expression = (typeof EXPRESSIONS)[number]

/** One note of a gesture. Times are in beats, a beat being one of the voice's syllables; pitches in semitones from the
 * voice's own, before the voice scales them. */
interface Note {
  /** The quiet before it, beats. */
  gap?: number
  len: number
  from: number
  to: number
  /** Its vowel, a key of VOWELS: `m` is a hum with the mouth shut. Left out with `breath`, it is only air. */
  vowel: string
  onset?: Onset
  /** How loud, of the voice's loudness. */
  gain?: number
  /** Only breath: an intake, a puff, a sigh. */
  breath?: boolean
}

/** Each expression: what it is in a line, the mood it bends the voice into, and its gesture. */
export const GESTURES: Readonly<Record<Expression, { says: string; mood: Mood; notes: readonly Note[] }>> = {
  hello: {
    says: 'A bright two-note "he-yo", the second higher: it has seen you.',
    mood: 'pleased',
    notes: [
      { len: 0.9, from: 0, to: 2, vowel: 'e', onset: 'hiss' },
      { gap: 0.1, len: 1.5, from: 4, to: 1, vowel: 'o', onset: 'glide' },
    ],
  },
  happy: {
    says: 'A closed-mouth "mm-hm!", stepping up: content.',
    mood: 'pleased',
    notes: [
      { len: 0.9, from: 0, to: 1, vowel: 'm' },
      { gap: 0.15, len: 1.3, from: 4, to: 5, vowel: 'm', onset: 'hiss' },
    ],
  },
  excited: {
    says: 'Three quick chirps, each higher than the last: it cannot wait.',
    mood: 'excited',
    notes: [
      { len: 0.55, from: 2, to: 4, vowel: 'i', onset: 'stop' },
      { gap: 0.2, len: 0.55, from: 5, to: 7, vowel: 'i', onset: 'stop' },
      { gap: 0.2, len: 1, from: 8, to: 11, vowel: 'i', onset: 'stop' },
    ],
  },
  curious: {
    says: 'A hummed "hm?" that slides up: what is that?',
    mood: 'curious',
    notes: [{ len: 1.8, from: -1, to: 5, vowel: 'm', onset: 'hiss' }],
  },
  surprised: {
    says: 'A quick breath in, then "oh!" from high up.',
    mood: 'excited',
    notes: [
      { len: 0.5, from: 0, to: 0, vowel: 'a', breath: true, gain: 0.7 },
      { len: 1.3, from: 7, to: 5, vowel: 'o', gain: 1.1 },
    ],
  },
  unsure: {
    says: 'An "uh…", a pause, and a small "mm?" that does not quite rise: not sure.',
    mood: 'unsure',
    notes: [
      { len: 1.2, from: 0, to: -1, vowel: 'u', gain: 0.8 },
      { gap: 0.6, len: 1.4, from: -1, to: 1, vowel: 'm', gain: 0.75 },
    ],
  },
  sad: {
    says: 'A long "aww" that falls away.',
    mood: 'sorry',
    notes: [{ len: 2.6, from: 2, to: -5, vowel: 'a', onset: 'glide', gain: 0.85 }],
  },
  annoyed: {
    says: 'A low, short "hmph", and a puff of air.',
    mood: 'plain',
    notes: [
      { len: 0.9, from: -3, to: -5, vowel: 'm', onset: 'hiss' },
      { len: 0.5, from: -5, to: -5, vowel: 'o', breath: true, gain: 0.8 },
    ],
  },
  sleepy: {
    says: 'A yawn: "ahh" up, a long "oh" down, and a hum as it settles.',
    mood: 'sorry',
    notes: [
      { len: 1.4, from: 0, to: 4, vowel: 'a', gain: 0.8 },
      { len: 2.4, from: 4, to: -6, vowel: 'o', gain: 0.7 },
      { gap: 0.2, len: 1, from: -6, to: -7, vowel: 'm', gain: 0.5 },
    ],
  },
  laugh: {
    says: 'Four short "heh"s, each a little lower.',
    mood: 'pleased',
    notes: [0, 1, 2, 3].map(i => ({ gap: i ? 0.15 : 0, len: 0.45, from: 5 - i * 1.5, to: 4 - i * 1.5, vowel: 'e', onset: 'hiss' as const, gain: 1 - i * 0.08 })),
  },
}

/** How far a voice moves a gesture's pitch: mostly as far as it lets a mood show, a little by how wide its pitch
 * moves, and never quite flat. Oru's is about a quarter of the gesture, Kino's the most of the six. */
export const reachOf = (voice: Voice) => 0.1 + voice.moved * (voice.range / 2.5) ** 0.25

/** The shortest a beat is, ms. */
const MIN_BEAT = 150

/** A small seeded generator (mulberry32). */
function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** `expression` as `voice` makes it. `seed` 1 is the gesture as written; another seed moves it a little in pitch and pace,
 * so the same sound made twice is not quite the same. */
export function express(expression: Expression, voice: Voice, seed = 1): Utterance {
  const g = GESTURES[expression]
  const v = inMood(voice, g.mood)
  const reach = reachOf(voice)
  const rand = seeded(seed * 2654435761)
  const varied = seed !== 1
  const shift = varied ? (rand() * 2 - 1) * 0.8 * reach : 0
  // A beat is one of the voice's syllables, but never so short a note cannot be heard: the quickest voices are quick,
  // not gone. A note followed by another is held as the voice holds a syllable, never under 0.7 of it.
  const beat = Math.max(MIN_BEAT, 1000 / v.rate) * (varied ? 0.92 + 0.16 * rand() : 1)
  const hold = Math.max(0.7, v.hold)
  // A vowel as this mouth makes it: darker toward an "o" as the voice is, higher for a small mouth. A hum is not darkened.
  const round = VOWELS.o
  const shaped = ([f1, f2]: [number, number], bright = v.bright): [number, number] =>
    [(round[0] + (f1 - round[0]) * bright) * v.mouth, (round[1] + (f2 - round[1]) * bright) * v.mouth]
  const syllables: Syllable[] = []
  let at = 0
  g.notes.forEach((n, i, all) => {
    at += (n.gap ?? 0) * beat
    const last = i === all.length - 1
    const ms = n.len * beat * (last ? 1 : hold)
    const onset: Onset = n.breath ? 'hiss' : (n.onset ?? 'none')
    const hums = n.vowel === 'm'
    const [f1, f2] = shaped(VOWELS[n.vowel] ?? round, hums ? 1 : v.bright)
    const [g1, g2] = onset === 'hum' ? shaped(VOWELS.m, 1) : onset === 'glide' ? shaped(DARK) : [f1, f2]
    const from = semis(v.pitch, n.from * reach + shift)
    // Every note slides as the voice's syllables do: Zaza's chirp up, Lola's droop.
    const to = semis(v.pitch, n.to * reach + shift + (n.breath ? 0 : v.bend * 0.5))
    syllables.push({
      at, ms, from, to, f1, f2, g1, g2, onset,
      lead: n.breath ? ms : Math.min(LEAD[onset], ms * 0.4),
      gain: Math.min(1, v.loud * (n.gain ?? 1) * (hums ? 0.75 : 1)),
      tail: n.breath ? 0 : v.tail * TAIL * (last ? 1.6 : 0.6),
    })
    at += ms
  })
  const end = syllables.at(-1)
  const total = end ? end.at + end.ms : 0
  return { text: expression, syllables, words: [{ text: expression, at: 0, ms: total }], total }
}
