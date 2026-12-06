/* The agents' language, procedural: not words, noises shaped like them. It is always made from the real line: the
   text says what is meant and can be shown as a caption; the sound says who is speaking and how they mean it.
   A line is turned into syllables, one for each syllable of each word. A word always sounds the same, whatever line it
   is in: its tune comes from its own letters, its vowels and the consonants that open them from how it is spelt. The
   sentence it is in bends that: it falls toward its end, drops at a full stop, rises at a question, lifts at an
   exclamation. Small words (the, of, is) go by quickly; the others are leant on. Letters held are held: "Oooh" is long.
   Words with no vowel are sounds of their own: "hm" and "mm" are hummed, "shh" and "pff" are only breath.
   How it is said is the agent's `Voice`, and how it feels is a `Mood` that bends the voice as far as that agent lets
   it. Who each one is, and why its voice is the way it is, is in ../CHARACTERS.md: the numbers here follow that page.
   Pure: no sound is made here (./speak.ts plays an utterance). */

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
  /** How far every other syllable slides while it sounds, semitones: up above 0, a chirp; down below, a sigh. */
  bend: number
  /** Syllables a second. */
  rate: number
  /** How much of each syllable's time is sound, the rest the gap before the next: 1 runs them together. */
  hold: number
  /** The pause after a comma, and after a sentence, ms. */
  comma: number
  stop: number
  /** How fast its overtones fade: 1 a buzz, 2 soft as a whistle. */
  soft: number
  /** How much of every second overtone is missing: 0 full, 1 hollow as a pipe. */
  hollow: number
  /** How its mouth is shaped: 1 as written, less is darker and rounder, every vowel nearer an "o". */
  bright: number
  /** How small its mouth is: 1 a large one, more is smaller, every vowel higher. */
  mouth: number
  /** How much breath is in it, 0 none. */
  breath: number
  /** How far its pitch wavers as it holds a note, semitones either way, and how many times a second. */
  vibrato: number
  vibratoRate: number
  /** How much it leans on the words that matter and hurries the small ones: 0 every word the same. */
  stress: number
  /** How far an exclamation lifts a sentence, semitones. */
  exclaim: number
  /** How much a mood shows in it: 0 not at all, 1 fully, more than 1 it cannot hide a thing. */
  moved: number
  /** How loud, 0 to 1. */
  loud: number
  /** How far its head nods on each syllable, degrees. */
  nod: number
}

/** How a line is meant. Plain is the voice as it is. */
export const MOODS = ['plain', 'pleased', 'excited', 'curious', 'unsure', 'sorry'] as const
export type Mood = (typeof MOODS)[number]

/** What each mood does to a voice that shows it fully: pitch and bend in semitones added, rise in semitones added to a
 * question's, breath added, the rest multiplied. */
const BENT: Record<Mood, { pitch: number; range: number; rate: number; bend: number; fall: number; drop: number; rise: number; loud: number; breath: number; pause: number }> = {
  plain: { pitch: 0, range: 1, rate: 1, bend: 0, fall: 1, drop: 1, rise: 0, loud: 1, breath: 0, pause: 1 },
  // Higher and wider, each syllable turning up a little.
  pleased: { pitch: 2, range: 1.3, rate: 1.05, bend: 0.6, fall: 0.8, drop: 0.8, rise: 1, loud: 1.05, breath: 0, pause: 0.9 },
  // Higher still, faster and louder: it can hardly get it out.
  excited: { pitch: 4, range: 1.6, rate: 1.25, bend: 1, fall: 0.6, drop: 0.7, rise: 2, loud: 1.15, breath: 0, pause: 0.7 },
  // Turned up at the ends: its sentences hardly fall, and its questions rise further.
  curious: { pitch: 1.5, range: 1.2, rate: 1, bend: 0.8, fall: 0.4, drop: 0.4, rise: 2.5, loud: 1, breath: 0.05, pause: 1 },
  // Slower, quieter, more breath, and nothing quite lands: its full stops barely drop.
  unsure: { pitch: 0.5, range: 0.8, rate: 0.85, bend: 0.2, fall: 0.6, drop: 0.3, rise: 1, loud: 0.8, breath: 0.15, pause: 1.4 },
  // Lower, slower, flatter, falling away.
  sorry: { pitch: -2.5, range: 0.6, rate: 0.8, bend: -0.6, fall: 1.4, drop: 1.2, rise: -1, loud: 0.75, breath: 0.1, pause: 1.3 },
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
    fall: voice.fall * by(b.fall),
    drop: voice.drop * by(b.drop),
    rise: Math.max(0, voice.rise + b.rise * k),
    loud: Math.min(1, voice.loud * by(b.loud)),
    breath: Math.min(1, voice.breath + b.breath * k),
    comma: voice.comma * by(b.pause),
    stop: voice.stop * by(b.pause),
  }
}

/** How a syllable opens. A stop is a small click of breath (b, d, k, t); a hiss is breath before the voice (f, s, h,
 * th); a hum starts with the mouth shut (m, n); a glide slides into its vowel (l, r, w, y). */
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
}

/** One word of an utterance: when it is said, for a caption that follows the voice. */
export interface Said {
  text: string
  at: number
  ms: number
}

export interface Utterance {
  readonly text: string
  readonly syllables: readonly Syllable[]
  readonly words: readonly Said[]
  /** How long it all is, ms. */
  readonly total: number
}

/** Each vowel's two formants, Hz, as a deep voice has them; `m` is a mouth kept shut, a hum. */
const VOWELS: Record<string, [number, number]> = {
  a: [700, 1100], e: [480, 1700], i: [300, 2050], o: [430, 820], u: [330, 720], y: [320, 1900], m: [250, 1100],
}
const ROUND = VOWELS.o
/** Where a mouth is as a glide begins: dark for l, r and w, far forward for y. */
const DARK: [number, number] = [330, 950], FRONT: [number, number] = [290, 2000]
/** The families of consonant, the plainest to hear first: a cluster opens as the first of these it has. */
const FAMILIES: [Onset, RegExp][] = [['stop', /[bcdgjkpqtx]/], ['hiss', /[fhsvz]/], ['hum', /[mn]/], ['glide', /[lrwy]/]]
/** How long each opening takes, ms, at most. */
const LEAD: Record<Onset, number> = { none: 0, stop: 0, hiss: 60, hum: 55, glide: 50 }
/** The small words: said quickly and quietly by a voice that stresses. */
const SMALL = new Set(('a an the of to in on at for and or but is am are was were be it its as by if with from than that this '
  + 'i you we my your our me us have has had do does did will would can could').split(' '))

const semis = (hz: number, by: number) => hz * 2 ** (by / 12)

/** A number from 0 to 1 that is always the same for the same word and place in it. */
function chance(word: string, k: number) {
  let h = 2166136261 ^ k
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619)
  h ^= h >>> 13
  h = Math.imul(h, 0x5bd1e995)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}

/** How the consonants before a vowel open it. Pairs that are one sound count as that sound: th, sh, ph a hiss. */
function onsetOf(cluster: string): Onset {
  const c = cluster.replace(/th|sh|ph/g, 's').replace(/ch|ck/g, 'k').replace(/wh/g, 'w').replace(/ng/g, 'n')
  return FAMILIES.find(([, has]) => has.test(c))?.[0] ?? 'none'
}

interface Part {
  /** Its vowel, a key of VOWELS. */
  vowel: string
  onset: Onset
  /** Where its mouth opens from, for a glide. */
  open: [number, number] | null
  /** How much longer than a plain syllable: letters held. */
  stretch: number
  /** Only breath: no voice in it. */
  breath: boolean
}
const held = (letters: number, from: number) => Math.min(3, 1 + 0.45 * Math.max(0, letters - from))

/** A word's syllables: each run of vowels is one, opened by the consonants before it. A word with none is a sound of
 * its own: hummed if it is only h, m and n, only breath if it is only hisses and stops, else one or two plain ones. */
function syllablesOf(word: string): Part[] {
  const w = word.toLowerCase()
  const found = [...w.matchAll(/[aeiouy]+/g)]
  // A silent e at the end is no syllable of its own, but for the -le of "remarkable".
  const runs = found.filter((m, i) => !(i > 0 && i === found.length - 1 && m[0] === 'e' && m.index + 1 === w.length && !/[^aeiouy]le$/.test(w))
    // Nor is the e of a final -ed, but after t or d ("filed", not "wanted").
    && !(i > 0 && i === found.length - 1 && m[0] === 'e' && /[^td]ed$/.test(w) && m.index + 2 === w.length))
  if (runs.length) return runs.map((m, i) => {
    const before = w.slice(i ? runs[i - 1].index + runs[i - 1][0].length : 0, m.index)
    // A y before a vowel is a glide into it ("you", "yes"), and the u after a q is no vowel ("question").
    const glides = m[0].length > 1 && m[0][0] === 'y'
    const skip = glides || (m[0].length > 1 && m[0][0] === 'u' && before.endsWith('q')) ? 1 : 0
    const onset = glides && onsetOf(before) === 'none' ? 'glide' : onsetOf(before)
    return {
      vowel: m[0][skip], onset, open: onset === 'glide' ? (glides || before.endsWith('y') ? FRONT : DARK) : null,
      stretch: /(.)\1\1/.test(m[0]) ? held(m[0].length, 2) : 1, breath: false,
    }
  })
  if (/^[hmn]+$/.test(w) && /[mn]/.test(w)) return [...w.matchAll(/h*([mn]+)/g)].map(m => ({
    vowel: 'm', onset: m[0][0] === 'h' ? 'hiss' : 'none', open: null, stretch: held(m[1].length, 1), breath: false,
  }))
  if (/^[cfhkpstz]+$/.test(w)) return [{ vowel: 'o', onset: 'hiss', open: null, stretch: held(w.length, 2), breath: true }]
  // Anything else, such as a number: one or two plain syllables, the first opened hard.
  return Array.from({ length: Math.min(2, Math.max(1, Math.ceil(w.length / 2))) }, (_, i) => {
    const onset = i ? 'none' : onsetOf(w[0]) === 'none' ? 'stop' : onsetOf(w[0])
    return { vowel: 'o', onset, open: onset === 'glide' ? DARK : null, stretch: 1, breath: false }
  })
}

/** `text` as `voice` says it, in `mood`. */
export function utter(text: string, voice: Voice, mood: Mood = 'plain'): Utterance {
  const v = inMood(voice, mood)
  const beat = 1000 / v.rate
  // A vowel as this mouth makes it: darker toward an "o", then higher for a small mouth. A hum is not darkened.
  const shaped = ([f1, f2]: [number, number], bright = v.bright): [number, number] =>
    [(ROUND[0] + (f1 - ROUND[0]) * bright) * v.mouth, (ROUND[1] + (f2 - ROUND[1]) * bright) * v.mouth]
  const syllables: Syllable[] = []
  const said: Said[] = []
  let at = 0
  // A sentence at a time: its pitch falls from its start to its end, and its last syllable says how it ends.
  for (const sentence of text.match(/[^.!?]+[.!?]*/g) ?? []) {
    const ends = sentence.match(/[.!?]*\s*$/)?.[0] ?? ''
    const asks = ends.includes('?'), cries = ends.includes('!')
    const words: ({ pause: number } | { pause: 0; word: string; parts: Part[] })[] = []
    for (const part of sentence.split(/([,;:—–…])/)) {
      if (/^[,;:—–…]$/.test(part)) words.push({ pause: part === '…' ? v.comma * 1.6 : v.comma })
      else for (const word of part.match(/[\p{L}\p{N}'’]+/gu) ?? []) words.push({ pause: 0, word, parts: syllablesOf(word) })
    }
    const count = words.reduce((n, w) => n + ('parts' in w ? w.parts.length : 0), 0)
    let n = 0
    for (const w of words) {
      if (!('parts' in w)) {
        at += w.pause
        continue
      }
      const key = w.word.toLowerCase()
      const small = SMALL.has(key)
      const began = at
      let ended = at
      w.parts.forEach((p, i, all) => {
        const last = ++n === count
        const along = count > 1 ? (n - 1) / (count - 1) : 0
        // Its tune is the word's own; the sentence falls under it, and a word that matters is leant on.
        const tune = (chance(key, i) * 2 - 1) * v.range
        const lean = !small && i === 0 ? v.stress * 2 : 0
        const from = semis(v.pitch, tune + lean + (cries ? v.exclaim : 0) - v.fall * along)
        const to = last ? semis(from, asks ? v.rise : -v.drop) : semis(from, v.bend)
        // A word's first syllable is a little longer and louder; a sentence's last is held; a small word is hurried.
        const weight = small ? 1 - 0.25 * v.stress : i === 0 ? 1 + 0.2 * v.stress : 1
        const ms = beat * p.stretch * (last ? 1.7 : i === 0 && all.length > 1 ? 1.15 : 1) * weight
        const sound = ms * v.hold
        const hums = p.vowel === 'm'
        const [f1, f2] = shaped(VOWELS[p.vowel] ?? ROUND, hums ? 1 : v.bright)
        const [g1, g2] = p.onset === 'hum' ? shaped(VOWELS.m, 1) : p.open ? shaped(p.open) : [f1, f2]
        const gain = v.loud * (i === 0 ? 1 : 0.85) * (small ? 1 - 0.3 * v.stress : 1) * (cries ? 1.1 : 1) * (hums ? 0.6 : 1)
        syllables.push({
          at, ms: sound, from, to, f1, f2, g1, g2,
          onset: p.onset, lead: p.breath ? sound : Math.min(LEAD[p.onset], sound * 0.4), gain: Math.min(1, gain),
        })
        ended = at + sound
        at += ms
      })
      said.push({ text: w.word, at: began, ms: ended - began })
      at += beat * 0.25
    }
    at += v.stop
  }
  const end = syllables.at(-1)
  return { text, syllables, words: said, total: end ? end.at + end.ms : 0 }
}

/** How far into a syllable the utterance is at `t` ms, 0 between them, rising to 1 in the middle of one: what a nod follows. */
export function mouthAt(u: Utterance, t: number): number {
  for (const s of u.syllables) if (t >= s.at && t < s.at + s.ms) return Math.sin((Math.PI * (t - s.at)) / s.ms)
  return 0
}

/** The word being said at `t` ms, by its place in `u.words`; the one last said between two; -1 before the first. */
export function wordAt(u: Utterance, t: number): number {
  let i = -1
  while (i + 1 < u.words.length && u.words[i + 1].at <= t) i++
  return i
}

/** Each agent's voice, by its id. Why each is as it is: ../CHARACTERS.md. An agent's shape is its throat (`soft`,
 * `hollow`), its material is how its syllables join (`hold`, `vibrato`), and its temperament is the rest. */
export const VOICES: Readonly<Record<string, Voice>> = {
  // The sphere, slime: round and warm, low but not deep, every syllable running into the next. Even and unhurried; its
  // questions rise kindly, because it asks them to hear the answer.
  bali: { pitch: 150, range: 2.2, fall: 2, drop: 2.5, rise: 4, bend: -0.2, rate: 4.2, hold: 0.96, comma: 260, stop: 460, soft: 1.5, hollow: 0.3, bright: 0.7, mouth: 1.1, breath: 0.22, vibrato: 0.15, vibratoRate: 4.5, stress: 0.4, exclaim: 1.5, moved: 0.6, loud: 0.7, nod: 4 },
  // The cube, a ball: a square wave, bright and blocky, each syllable its own block with air between. Fast, loud, wide,
  // every syllable turning up; it leans hard on the words that matter and an exclamation lifts the whole sentence.
  kino: { pitch: 235, range: 4, fall: 1.5, drop: 3, rise: 5, bend: 1, rate: 6.4, hold: 0.62, comma: 140, stop: 260, soft: 1, hollow: 1, bright: 1, mouth: 1.2, breath: 0.05, vibrato: 0, vibratoRate: 6, stress: 0.9, exclaim: 4, moved: 1.2, loud: 0.9, nod: 7 },
  // The cone, jelly: the point of it, a whistle, the highest and fastest of the six. Every syllable is a chirp upward,
  // with a quick jelly wobble; it hardly falls at a full stop, so everything it says sounds a little like a question.
  zaza: { pitch: 430, range: 6, fall: 0.5, drop: 1.5, rise: 7, bend: 3, rate: 8, hold: 0.55, comma: 110, stop: 200, soft: 2, hollow: 1, bright: 1, mouth: 1.4, breath: 0.08, vibrato: 0.3, vibratoRate: 9, stress: 0.7, exclaim: 3, moved: 1, loud: 0.75, nod: 5 },
  // The hexagonal prism, a ball: a hive's drone. Very deep, almost one note, unhurried and exact; every sentence ends by
  // dropping, a question barely rises, and no mood gets far into it. Every word gets the same weight: that is the
  // deadpan. Its head hardly moves as it speaks. (The user's direction, 2026-12-06: a very deep voice, serious, dry.)
  oru: { pitch: 78, range: 0.8, fall: 2.5, drop: 4, rise: 1, bend: -0.4, rate: 4.6, hold: 0.82, comma: 220, stop: 420, soft: 1, hollow: 0, bright: 0.55, mouth: 1, breath: 0.12, vibrato: 0, vibratoRate: 5, stress: 0.15, exclaim: 0.3, moved: 0.2, loud: 0.8, nod: 2.5 },
  // The cylinder, a ball: a pipe, hollow and soft. Quiet, careful, with long commas because it thinks before the next
  // part; its sentences come down gently, never hard, and there is breath in it.
  mira: { pitch: 205, range: 2, fall: 1.5, drop: 2, rise: 3, bend: -0.3, rate: 4, hold: 0.8, comma: 340, stop: 520, soft: 1.5, hollow: 0.85, bright: 0.75, mouth: 1.15, breath: 0.25, vibrato: 0.1, vibratoRate: 5, stress: 0.5, exclaim: 1, moved: 0.5, loud: 0.6, nod: 3.5 },
  // The hemisphere, slime: a bubble half-risen. A sing-song, slow and wide, all run together, wavering as it holds a
  // note, with the most breath of the six. Its sentences do not come down: they drift off where they are.
  lola: { pitch: 290, range: 5, fall: 0.5, drop: 0.5, rise: 5, bend: 0.6, rate: 3.6, hold: 1, comma: 380, stop: 560, soft: 1.8, hollow: 0.1, bright: 0.85, mouth: 1.25, breath: 0.35, vibrato: 0.5, vibratoRate: 5, stress: 0.6, exclaim: 2, moved: 0.9, loud: 0.65, nod: 5 },
}

/** Things each agent says, to try its voice on: the first is its line in the cast. */
export const LINES: Readonly<Record<string, readonly string[]>> = {
  bali: [
    'Hey there. What are we doing today?',
    'Take your time. I am here.',
    'This way. It is not far.',
    'Good question. Let us ask Zaza.',
  ],
  kino: [
    'On it. Watch this.',
    'Done! Want another one?',
    'I can build that. I can build that right now.',
    'Bigger? Yes. Bigger!',
  ],
  zaza: [
    'Found something. Two things, actually.',
    'Ooh, what is that? Wait, I will go look.',
    'Back! It was a door. A very good door.',
    'Did you see? Did you see it?',
  ],
  oru: [
    'I have that. From the twelfth.',
    'Filed. Under things you will ask for again.',
    'I am delighted. This is my delighted face.',
    'You moved the pointer. Remarkable.',
  ],
  mira: [
    'Nearly. One thing, then it’s good.',
    'I read it twice. The second line is the true one.',
    'This part is lovely. Keep this part.',
    'Hm. May I show you something small?',
  ],
  lola: [
    'Ooh. What if it did this instead?',
    'Mmm, imagine it bigger. And pink.',
    'Take all three. I have more.',
    'What if… no. Yes. What if it floated?',
  ],
}

/** Something that happens to an agent as it lives (./life.ts): it notices the pointer, greets it with a hop, loses
 * interest and drifts off, or hops because it cannot sit still. */
export type Moment = 'notice' | 'greet' | 'drift' | 'hop'

/** A small sound an agent makes when something happens: a sound-word said in a mood, and how often it bothers, 0 to 1. */
export interface Call { text: string; mood: Mood; odds: number }

/** Each agent's small sounds, by its id and the moment. A moment left out passes in silence. */
export const CALLS: Readonly<Record<string, Partial<Record<Moment, Call>>>> = {
  bali: { notice: { text: 'Mm.', mood: 'pleased', odds: 0.5 } },
  kino: { greet: { text: 'Hey hey!', mood: 'excited', odds: 1 }, notice: { text: 'Oh!', mood: 'pleased', odds: 0.5 }, hop: { text: 'Hup!', mood: 'pleased', odds: 0.35 } },
  zaza: { notice: { text: 'Oh?', mood: 'curious', odds: 0.7 }, drift: { text: 'Ooh.', mood: 'pleased', odds: 0.4 } },
  oru: { notice: { text: 'Hm.', mood: 'plain', odds: 0.5 } },
  mira: { notice: { text: 'Hm?', mood: 'curious', odds: 0.5 } },
  lola: { notice: { text: 'Oooh.', mood: 'pleased', odds: 0.6 }, drift: { text: 'Mmm.', mood: 'plain', odds: 0.4 } },
}
