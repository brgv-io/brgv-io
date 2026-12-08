/* @brgv/agents as a package swatch shows: the six together, then each one with its look, what it does and its voice as controls.
   Only this file needs the item contract (@brgv/item); the engine has no dependencies. */
import { controlsFor, z } from '@brgv/item'
import type { Docs, Item, Level, Sections } from '@brgv/item'
import { AGENT_PAINTS } from './agent-colours.ts'
import { AGENT_SHAPES } from './agent-shape.ts'
import { AGENT_TEXTURES } from './agent-texture.ts'
import { AGENT_FACE } from './agent-face.ts'
import { COLOUR_NAMES } from './properties.ts'
import type { CharacterLook } from './agent-body.ts'
import { CAST, type CastMember } from './cast.ts'
import { DOINGS, type Doing } from './play.ts'
import { temperamentOf, type Temperament } from './temperament.ts'
import { MOODS, VOICES, type Mood, type Voice } from './voice.ts'

export const name = '@brgv/agents'
export const says = 'What the six agents (Bali, Kino, Zaza, Oru, Mira and Lola) look, move and sound like.'
export const icon = 'bot'
export const levels: readonly Level[] = ['kind']
export const sections: Sections = {
  cast: { says: 'The six together, each in its nest, with a roll call.' },
  agent: { says: 'One agent each, its look, temperament and voice as controls, and Speak to hear it.' },
}

/** One agent as an item draws it: who it is, its look, what it is doing, and its voice and the mood it speaks in. */
export interface AgentData { id: string; look: CharacterLook; temper: Temperament; doing: Doing; voice: Voice; mood: Mood }
/** All six as an item draws them: their looks in order, and what they are doing. */
export interface CastData { looks: CharacterLook[]; tempers: Temperament[]; doing: Doing }

const DOING = z.enum(DOINGS as [Doing, ...Doing[]]).meta({
  title: 'Doing',
  description: 'Itself: living by its temperament, and noticing the pointer. Still, Jump or Dive: only that, the same for every agent.',
})

/** The same controls, each put under the tab `group` is: swatch shows a tab a group. */
const grouped = <T extends Record<string, z.ZodType>>(group: string, controls: T): T =>
  Object.fromEntries(Object.entries(controls).map(([path, c]) => [path, c.meta({ ...c.meta(), group })])) as T

const agentControls = (data: AgentData) => controlsFor(data, {
  doing: DOING,
  ...grouped('Look', LOOK),
  ...grouped('Face', FACE),
  ...grouped('Life', TEMPER),
  ...grouped('Voice', VOICE),
})

const EYES = 'look.face.eyes.values'
/** Its eyes. */
const FACE = {
  [`${EYES}.eye-shape`]: z.enum(['round', 'almond']).meta({ title: 'Eye shape', description: 'Round, or an almond pointed at both ends.' }),
  [`${EYES}.eye-point`]: z.number().min(0).max(1).multipleOf(0.01).meta({ title: 'Point', description: 'How pointed an almond’s ends are. 0 is an oval.' }),
  [`${EYES}.eye-slant`]: z.number().min(-1).max(1).multipleOf(0.01).meta({ title: 'Slant', description: 'An almond’s outer end up, or down below 0.' }),
  [`${EYES}.eye-rim`]: z.number().min(0).max(0.5).multipleOf(0.01).meta({ title: 'Rim', description: 'A rim round each eye, of the eye’s radius. 0 is none.' }),
  [`${EYES}.eye-rim-colour`]: z.enum(COLOUR_NAMES as unknown as [string, ...string[]]).meta({ title: 'Rim colour', description: 'What the rim is drawn in. Shade is its body’s dark side.' }),
  [`${EYES}.eye-size`]: z.number().min(0).max(0.6).multipleOf(0.01).meta({ title: 'Eye size', description: 'Each eye across, of the head’s.' }),
  [`${EYES}.eye-spacing`]: z.number().min(0).max(1).multipleOf(0.01).meta({ title: 'Spacing', description: 'How far apart, of the head across.' }),
  [`${EYES}.eye-height`]: z.number().min(-0.8).max(0.8).multipleOf(0.01).meta({ title: 'Height', description: 'Over the head’s middle, or under it below 0.' }),
  [`${EYES}.eye-colour`]: z.enum(COLOUR_NAMES as unknown as [string, ...string[]]).meta({ title: 'Eye colour', description: 'What the eyes are drawn in.' }),
}

/** Every eye setting the Face tab shows, at its default where a look leaves it out. */
const withEyes = (look: CharacterLook): CharacterLook => {
  const eyes = (look.face as Record<string, { values?: Record<string, unknown> }>).eyes ?? {}
  const defaults = Object.fromEntries(AGENT_FACE.find(s => s.id === 'eyes')!.settings.filter(p => p.set === 'look').map(p => [p.id, p.default]))
  return { ...look, face: { ...look.face, eyes: { ...eyes, values: { ...defaults, ...eyes.values } } } } as CharacterLook
}

/** Its give in 3D, as made unless its look sets it: set on no agent yet, so each starts at its material's. */
const withGive = (look: CharacterLook): CharacterLook => ({ ...look, body: { 'give-stretch': 1, 'give-squash': 1, 'give-wobble': 1, ...look.body } })

/** What it looks like. */
const LOOK = {
  'look.body.paint': z.enum(AGENT_PAINTS.map(p => p.value) as [string, ...string[]]).meta({ title: 'Paint', description: 'Its colour.' }),
  'look.body.shape': z.enum(AGENT_SHAPES).meta({ title: 'Shape', description: 'The solid its head is, with soft edges.' }),
  'look.body.body': z.enum(['ball', 'jelly', 'slime']).meta({ title: 'Material', description: 'How it lands, settles and breathes: a ball barely settles, jelly softens, slime pools.' }),
  'look.body.texture': z.enum(AGENT_TEXTURES).meta({ title: 'Surface', description: 'Marks drawn on its surface, bending with it. None is plain.' }),
  'look.body.size': z.number().min(0.1).max(0.9).multipleOf(0.01).meta({ title: 'Size', description: 'Its head across, of its nest.' }),
  'look.body.spread': z.number().min(0).max(0.6).multipleOf(0.01).meta({ title: 'Weight', description: 'How far it settles under its own weight, resting: its base spreads on what it rests on. 0 barely touches.' }),
  'look.body.give-stretch': z.number().min(0).max(2).multipleOf(0.05).meta({ title: 'Stretch', description: 'How far speed stretches it along its way, of what its material does. In 3D.' }),
  'look.body.give-squash': z.number().min(0).max(2).multipleOf(0.05).meta({ title: 'Squash', description: 'How flat a landing squashes it, of what its material does. In 3D.' }),
  'look.body.give-wobble': z.number().min(0).max(2).multipleOf(0.05).meta({ title: 'Wobble', description: 'How long it wobbles after landing, of what its material does: 0 it stops at once. In 3D.' }),
  'look.body.shade': z.number().min(0).max(1).multipleOf(0.01).meta({ title: 'Shade', description: 'How dark its side away from the light is. 0 is flat.' }),
  'look.body.rotate-y': z.number().min(-180).max(180).multipleOf(1).meta({ title: 'Turn', description: 'Turned about its upright, in degrees.' }),
}

const ms = (max: number, step = 100) => z.number().min(0).max(max).multipleOf(step)
const share = () => z.number().min(0).max(1).multipleOf(0.05)
/** Its temperament: what it does while it is being itself. */
const TEMPER = {
  'temper.blinkEvery': ms(9000).meta({ title: 'Blink every', description: 'From one blink to the next, in ms, on average. 0 never blinks.' }),
  'temper.blink': z.number().min(40).max(1000).multipleOf(10).meta({ title: 'Blink', description: 'One blink, shut and open again, in ms. Long is a slow blink.' }),
  'temper.blinkJitter': share().meta({ title: 'Blink unevenness', description: 'How uneven its blinks are: 0 like a clock.' }),
  'temper.breath': ms(10000).meta({ title: 'Breath', description: 'One breath at rest, in ms. 0 does not breathe.' }),
  'temper.glanceEvery': ms(12000).meta({ title: 'Glance every', description: 'From one glance away to the next, in ms, on average. 0 never glances.' }),
  'temper.glanceHold': ms(5000, 20).meta({ title: 'Glance hold', description: 'How long a glance stays where it went, in ms.' }),
  'temper.glanceReach': share().meta({ title: 'Glance reach', description: 'How far a glance goes, of as far as an eye can.' }),
  'temper.gazeUp': z.number().min(-1).max(1).multipleOf(0.05).meta({ title: 'Resting gaze', description: 'Where its eyes rest when nothing has them: up above 0, down below.' }),
  'temper.eyeSpeed': z.number().min(20).max(1500).multipleOf(20).meta({ title: 'Eye speed', description: 'How long its eyes take to get where they are going, in ms. Small snaps, large drifts.' }),
  'temper.notice': z.number().min(0).max(8).multipleOf(0.5).meta({ title: 'Notices from', description: 'How near the pointer must come to be noticed, in cells from its nest.' }),
  'temper.noticeDelay': ms(2000, 50).meta({ title: 'Takes to notice', description: 'How long the pointer is near before it turns to look, in ms.' }),
  'temper.attention': ms(6000).meta({ title: 'Attention', description: 'How long it watches the pointer before it drifts off for a while, in ms. 0 watches for as long as it is there.' }),
  'temper.follow': share().meta({ title: 'Follows', description: 'How far its eyes go toward the pointer, of as far as an eye can.' }),
  'temper.perk': share().meta({ title: 'Perks up', description: 'How much wider its lids open while it watches, of the way to fully open.' }),
  'temper.tilt': z.number().min(0).max(20).multipleOf(1).meta({ title: 'Head tilt', description: 'How far it tilts its head toward the pointer while it watches, in degrees. A sphere does not show it.' }),
  'temper.hopEvery': ms(12000).meta({ title: 'Hop every', description: 'From one little hop of its own to the next, in ms, on average. 0 never hops.' }),
  'temper.sway': z.number().min(0).max(20).multipleOf(1).meta({ title: 'Sway', description: 'How far it sways from side to side at rest, in degrees. A sphere does not show it.' }),
}

const semitones = (max: number, min = 0) => z.number().min(min).max(max).multipleOf(0.1)
/** Its voice: how it says a line (./voice.ts), heard with Speak. */
const VOICE = {
  mood: z.enum(MOODS).meta({ title: 'Mood', description: 'How its lines are meant. Plain is its voice as it is; the others bend it as far as it lets a mood show.' }),
  'voice.pitch': z.number().min(40).max(600).multipleOf(1).meta({ title: 'Pitch', description: 'The note it speaks round, in Hz.' }),
  'voice.range': semitones(8).meta({ title: 'Pitch range', description: 'How far its pitch moves from syllable to syllable, in semitones either way. 0 is a drone.' }),
  'voice.fall': semitones(6).meta({ title: 'Sentence fall', description: 'How far its pitch has fallen by the end of a sentence, in semitones.' }),
  'voice.drop': semitones(8).meta({ title: 'Full stop', description: 'How much further the last syllable of a sentence drops, in semitones.' }),
  'voice.rise': semitones(10).meta({ title: 'Question', description: 'How far a question’s last syllable rises, in semitones.' }),
  'voice.bend': semitones(5, -3).meta({ title: 'Syllable bend', description: 'How far each syllable slides while it sounds, in semitones. Above 0 is a chirp, below is a sigh.' }),
  'voice.rate': z.number().min(2).max(10).multipleOf(0.1).meta({ title: 'Rate', description: 'Syllables a second.' }),
  'voice.hold': z.number().min(0.3).max(1).multipleOf(0.01).meta({ title: 'Hold', description: 'How much of each syllable’s time is sound. 1 runs them together; less leaves air between.' }),
  'voice.comma': ms(800, 10).meta({ title: 'Comma', description: 'The pause after a comma, in ms.' }),
  'voice.stop': ms(1200, 10).meta({ title: 'Sentence pause', description: 'The pause after a sentence, in ms.' }),
  'voice.soft': z.number().min(1).max(3).multipleOf(0.1).meta({ title: 'Softness', description: 'How fast its overtones fade. 1 is a buzz, 2 soft as a whistle.' }),
  'voice.hollow': share().meta({ title: 'Hollowness', description: 'How much of every second overtone is missing. 0 is full, 1 hollow as a pipe.' }),
  'voice.bright': share().meta({ title: 'Brightness', description: 'How its mouth is shaped. 1 as written; less is darker, every vowel nearer an “o”.' }),
  'voice.mouth': z.number().min(0.8).max(1.6).multipleOf(0.05).meta({ title: 'Mouth', description: 'How small its mouth is. 1 is a large one; more is smaller, every vowel higher.' }),
  'voice.breath': z.number().min(0).max(1).multipleOf(0.01).meta({ title: 'Breath', description: 'How much breath is in its voice. 0 none.' }),
  'voice.vibrato': z.number().min(0).max(1.5).multipleOf(0.05).meta({ title: 'Waver', description: 'How far its pitch wavers as it holds a note, in semitones either way.' }),
  'voice.vibratoRate': z.number().min(0).max(12).multipleOf(0.5).meta({ title: 'Waver rate', description: 'How many times a second it wavers.' }),
  'voice.stress': share().meta({ title: 'Stress', description: 'How much it leans on the words that matter and hurries the small ones. 0 gives every word the same weight.' }),
  'voice.exclaim': semitones(6).meta({ title: 'Exclamation', description: 'How far an exclamation lifts a sentence, in semitones.' }),
  'voice.moved': z.number().min(0).max(1.5).multipleOf(0.05).meta({ title: 'Shows a mood', description: 'How much a mood shows in its voice. 0 not at all, 1 fully.' }),
  'voice.loud': share().meta({ title: 'Loudness', description: 'How loud it is.' }),
  'voice.nod': z.number().min(0).max(12).multipleOf(0.5).meta({ title: 'Nod', description: 'How far its head nods on each syllable, in degrees.' }),
}

const agentItem = (m: CastMember): Item<AgentData> => {
  const data: AgentData = { id: m.id, look: withGive(withEyes(structuredClone(m.look) as CharacterLook)), temper: temperamentOf(m.id), doing: 'itself', voice: { ...VOICES[m.id] }, mood: 'plain' }
  return {
    id: m.id, name: `${m.name}, the ${m.role}`, kind: 'agent',
    says: `${m.for} ${m.words.join(', ')[0].toUpperCase()}${m.words.join(', ').slice(1)}. “${m.voice}”`,
    data, controls: agentControls(data),
  }
}

const castData: CastData = { looks: CAST.map(m => structuredClone(m.look) as CharacterLook), tempers: CAST.map(m => temperamentOf(m.id)), doing: 'itself' }
const cast: Item<CastData> = {
  id: 'cast', name: 'The six', kind: 'cast', data: castData,
  says: 'Every agent in its nest, on a field of empty ones, as they sat on the portfolio: one name each, one shape, one paint.',
  controls: controlsFor(castData, { doing: DOING }),
}

export const items: readonly Item[] = [cast, ...CAST.map(agentItem)]

const STAGE_PART = {
  name: 'AgentStage', renders: '<svg>', attributes: ['data-agent-field'],
  props: [
    { name: 'agents', type: 'readonly { look: CharacterLook; doing: Doing; temper?: Temperament; voice?: Voice; calls?: Partial<Record<Moment, Call>> }[]', required: true, says: 'The agents in the row, in order: each one’s look, what it is doing, its temperament for when it is itself, and its voice and small sounds for a stage whose sound is on.' },
    { name: 'controls', type: 'Ref<{ say(index, text, voice, mood?): number; sound(on): void }>', required: false, says: 'Filled with what the stage can be told: say() has one agent say a line aloud, in noises, and gives back how long it takes; sound() turns their small sounds on or off. Both only from a press: a browser plays no sound before.' },
    { name: 'field', type: '{ across: number; down: number }', default: '{ across: 1, down: 1 }', required: false, says: 'Empty nests round the row: columns either side, rows above and below.' },
    { name: 'still', type: 'boolean', required: false, says: 'No motion of their own. Left out, it follows the system’s setting.' },
    { name: 'label', type: 'string', default: 'Agents', required: false, says: 'What a screen reader says.' },
  ],
}
/** How to use the agents in code. */
export const docs = async (): Promise<Readonly<Record<string, Docs>>> => Object.fromEntries(items.map(item => [item.id, {
  import: `import { AgentStage } from '@brgv/agents/react'\nimport { ${item.id === 'cast' ? 'CAST' : 'castMember'} } from '@brgv/agents/cast'`,
  parts: [STAGE_PART],
  examples: item.id === 'cast'
    ? [{ label: 'All six, being themselves', code: 'import { TEMPERAMENTS } from \'@brgv/agents/temperament\'\n\n<AgentStage agents={CAST.map(m => ({ look: m.look, doing: \'itself\', temper: TEMPERAMENTS[m.id] }))} className="w-full" />' }]
    : [
        { label: 'This one, still', code: `<AgentStage agents={[{ look: castMember('${item.id}')!.look, doing: 'still' }]} className="size-40" />` },
        { label: 'Its moment t ms into a jump, to paint yourself', code: `import { loopOf } from '@brgv/agents/play'\n\nconst frame = loopOf(castMember('${item.id}')!.look, 'jump', { cell: 96, gap: 16 }, 0).at(t)` },
        { label: 'A line as it says it: syllables as data, and each word’s time for a caption', code: `import { VOICES, utter } from '@brgv/agents/voice'\n\nconst said = utter(castMember('${item.id}')!.voice, VOICES.${item.id}, 'pleased')` },
      ],
  tokens: [],
  source: 'packages/agents/src/react.tsx',
} satisfies Docs]))
