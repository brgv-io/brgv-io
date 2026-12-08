/* The voices, by name: each a set of numbers in ../voices.json, with a line on what it is and the group it is listed
   under. Here too is every setting of a voice as data: what it is called, what it does, and
   how far it goes, so a viewer draws a control for each and a voice from anywhere is brought within them. */
import BOOK from '../voices.json' with { type: 'json' }
import type { Voice } from './voice.ts'

/** One setting of a voice: its name for a person, what it does, its range and its step, and the section it sits in. */
export interface Setting {
  readonly key: keyof Voice
  readonly title: string
  readonly says: string
  readonly min: number
  readonly max: number
  readonly step: number
  readonly section: 'Pitch' | 'Pace' | 'Throat and mouth' | 'Manner'
}

/** Every setting of a voice, in the order a viewer shows them. */
export const SETTINGS: readonly Setting[] = [
  { key: 'pitch', section: 'Pitch', title: 'Pitch', min: 40, max: 600, step: 1, says: 'The note it speaks round, in Hz. About 80 is very deep, 120 a man’s, 210 a woman’s, 300 and up a child’s.' },
  { key: 'range', section: 'Pitch', title: 'Pitch range', min: 0, max: 8, step: 0.1, says: 'How wide its pitch moves, in semitones either way: with Shows a mood, how far an expression’s pitch moves. 0 is a drone.' },
  { key: 'bend', section: 'Pitch', title: 'Note bend', min: -3, max: 5, step: 0.1, says: 'How far each note slides while it sounds, in semitones. Above 0 is a chirp, below is a sigh.' },
  { key: 'vibrato', section: 'Pitch', title: 'Waver', min: 0, max: 1.5, step: 0.05, says: 'How far its pitch wavers as it holds a note, in semitones either way.' },
  { key: 'vibratoRate', section: 'Pitch', title: 'Waver rate', min: 0, max: 12, step: 0.5, says: 'How many times a second it wavers.' },
  { key: 'rate', section: 'Pace', title: 'Rate', min: 2, max: 10, step: 0.1, says: 'Notes a second: how fast an expression goes.' },
  { key: 'hold', section: 'Pace', title: 'Hold', min: 0.3, max: 1, step: 0.01, says: 'How much of each note’s time is sound. 1 runs them together; less leaves air between.' },
  { key: 'tail', section: 'Pace', title: 'Soft endings', min: 0, max: 1, step: 0.05, says: 'How softly a note ends. 0 cuts it off; 1 lets it die away as the mouth closes, longest at the end of a sound.' },
  { key: 'soft', section: 'Throat and mouth', title: 'Softness', min: 1, max: 3, step: 0.1, says: 'How fast its overtones fade. 1 is a buzz, 2 soft as a whistle.' },
  { key: 'hollow', section: 'Throat and mouth', title: 'Hollowness', min: 0, max: 1, step: 0.05, says: 'How much of every second overtone is missing. 0 is full, 1 hollow as a pipe.' },
  { key: 'bright', section: 'Throat and mouth', title: 'Brightness', min: 0, max: 1, step: 0.05, says: 'How its mouth is shaped. 1 as written; less is darker, every vowel nearer an “o”.' },
  { key: 'mouth', section: 'Throat and mouth', title: 'Mouth', min: 0.8, max: 1.6, step: 0.05, says: 'How small its mouth is: 1 is a large one, and more is smaller, every vowel higher. About 1.2 is a woman’s, 1.4 a child’s.' },
  { key: 'nose', section: 'Throat and mouth', title: 'Nose', min: 0, max: 1, step: 0.05, says: 'How much of its voice comes through its nose. 0 none, 1 a honk.' },
  { key: 'breath', section: 'Throat and mouth', title: 'Breath', min: 0, max: 1, step: 0.01, says: 'How much breath is in its voice. 0 none.' },
  { key: 'moved', section: 'Manner', title: 'Shows a mood', min: 0, max: 1.5, step: 0.05, says: 'How much a mood shows in its voice. 0 not at all, 1 fully.' },
  { key: 'loud', section: 'Manner', title: 'Loudness', min: 0, max: 1, step: 0.05, says: 'How loud it is.' },
  { key: 'nod', section: 'Manner', title: 'Nod', min: 0, max: 12, step: 0.5, says: 'How far a head nods on each note, in degrees, for a speaker that has one.' },
]

/** A voice with nothing of its own, in the middle of everything: what a setting left out is taken from. */
export const PLAIN: Voice = {
  pitch: 140, range: 2.5, bend: -0.2, rate: 4.6, hold: 0.88, tail: 0.5, soft: 1.2, hollow: 0.1, bright: 0.8, mouth: 1.05,
  nose: 0, breath: 0.12, vibrato: 0.1, vibratoRate: 5, moved: 0.7, loud: 0.75, nod: 4,
}

/** `raw` as a voice: every setting a number within its range and on its steps, and one left out or not a number as
 * the plain voice has it. Whatever else is in `raw` is dropped. */
export function checkVoice(raw: unknown): Voice {
  const given = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return Object.fromEntries(SETTINGS.map(s => {
    const n = typeof given[s.key] === 'number' && Number.isFinite(given[s.key]) ? (given[s.key] as number) : PLAIN[s.key]
    const stepped = s.min + Math.round((Math.min(s.max, Math.max(s.min, n)) - s.min) / s.step) * s.step
    return [s.key, Number(Math.min(s.max, stepped).toFixed(4))]
  })) as unknown as Voice
}

/** A voice as it is kept: what it is in a line, the group it is listed under, and its settings. */
export interface Kept {
  readonly says: string
  readonly group: string
  readonly voice: Voice
}

/** A name a voice can be kept under: lower case letters, digits and dashes, beginning with a letter. */
export const NAME = /^[a-z][a-z0-9-]{0,30}$/

/** Every kept voice, by its name, in the file's order, each checked. */
export const KEPT: Readonly<Record<string, Kept>> = Object.fromEntries(Object.entries(BOOK as Record<string, Partial<Kept>>).map(([name, k]) => [name, {
  says: String(k.says ?? ''), group: String(k.group ?? 'Kept'), voice: checkVoice(k.voice),
}]))

/** Every voice, by its name. */
export const VOICES: Readonly<Record<string, Voice>> = Object.fromEntries(Object.entries(KEPT).map(([name, k]) => [name, k.voice]))
