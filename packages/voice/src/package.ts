/* @brgv/voice as a package swatch shows: every kept voice with each of its settings as a control, to hear, change and
   keep. Only this file needs the item contract (@brgv/item); the language and the player have no dependencies. */
import { controlsFor, z } from '@brgv/item'
import type { Docs, Item, Level } from '@brgv/item'
import { EXPRESSIONS, type Expression } from './express.ts'
import type { Voice } from './voice.ts'
import { KEPT, SETTINGS } from './voices.ts'

export const name = '@brgv/voice'
export const says = 'Voices made of noise, as data: each a set of numbers under a name. Hear one make every expression, change every setting, and keep it; whoever makes a sound picks one by name.'
export const icon = 'audio-lines'
export const levels: readonly Level[] = ['group']

/** One voice as an item draws it: its name, its settings, and the expression it starts on. */
export interface VoiceData { name: string; voice: Voice; expression: Expression }

const voiceItem = (id: string): Item<VoiceData> => {
  const kept = KEPT[id]
  const data: VoiceData = { name: id, voice: { ...kept.voice }, expression: 'hello' }
  return {
    id, name: id[0].toUpperCase() + id.slice(1), kind: 'voice', group: kept.group, says: kept.says, data,
    controls: controlsFor(data, {
      expression: z.enum(EXPRESSIONS).meta({ title: 'Expression', description: 'The sound it plays first. Every expression has its own button beside the picture.' }),
      ...Object.fromEntries(SETTINGS.map(s => [`voice.${s.key}`, z.number().min(s.min).max(s.max).multipleOf(s.step).meta({ title: s.title, description: s.says })])),
    }),
  }
}

export const items: readonly Item[] = Object.keys(KEPT).map(voiceItem)

/** How to use a voice in code. */
export const docs = async (): Promise<Readonly<Record<string, Docs>>> => Object.fromEntries(items.map(item => [item.id, {
  import: 'import { VOICES, express } from \'@brgv/voice\'\nimport { speak } from \'@brgv/voice/speak\'',
  parts: [],
  examples: [
    { label: 'An expression as this voice makes it: its notes as data', code: `const laugh = express('laugh', VOICES.${item.id})` },
    { label: 'Aloud, from a press: a browser plays no sound before one', code: `const ctx = new AudioContext()\nspeak(ctx, laugh, VOICES.${item.id})` },
    { label: 'A voice from anywhere, brought within every setting’s range', code: 'import { checkVoice } from \'@brgv/voice/voices\'\n\nconst voice = checkVoice(JSON.parse(text))' },
  ],
  tokens: [],
  source: 'packages/voice/voices.json',
} satisfies Docs]))
