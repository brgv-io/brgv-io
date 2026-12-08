/* @brgv/agents as a package swatch shows: the six together, then each one with its look, what it does and which voice it speaks in as controls.
   Only this file needs the item contract (@brgv/item); the engine has no dependencies. */
import { controlsFor, z } from '@brgv/item'
import type { Docs, Item, Level } from '@brgv/item'
import { AGENT_PAINTS } from './agent-colours.ts'
import { AGENT_SHAPES } from './agent-shape.ts'
import { AGENT_TEXTURES } from './agent-texture.ts'
import type { CharacterLook } from './agent-body.ts'
import { CAST, type CastMember } from './cast.ts'
import { DOINGS, type Doing } from './play.ts'
import { temperamentOf, type Temperament } from './temperament.ts'
import { VOICES } from '@brgv/voice'
import { SPEAKS } from './voice.ts'

export const name = '@brgv/agents'
export const says = 'The six agents, drawn live as SVG: Bali, Kino, Zaza, Oru, Mira and Lola, each with its own shape, paint, material, face and voice.'
export const icon = 'bot'
export const levels: readonly Level[] = ['kind']

/** One agent as an item draws it: who it is, its look, what it is doing, and the name of the voice it makes its sounds in. */
export interface AgentData { id: string; look: CharacterLook; temper: Temperament; doing: Doing; voice: string }
/** All six as an item draws them: their looks in order, and what they are doing. */
export interface CastData { looks: CharacterLook[]; tempers: Temperament[]; doing: Doing }

const DOING = z.enum(DOINGS as [Doing, ...Doing[]]).meta({
  title: 'Doing',
  description: 'Itself: living by its temperament, and noticing the pointer. Still, Bounce, Jump or Dive: only that, the same for every agent.',
})

const agentControls = (data: AgentData) => controlsFor(data, {
  doing: DOING,
  'look.body.paint': z.enum(AGENT_PAINTS.map(p => p.value) as [string, ...string[]]).meta({ title: 'Paint', description: 'Its colour.' }),
  'look.body.shape': z.enum(AGENT_SHAPES).meta({ title: 'Shape', description: 'The solid its head is, with soft edges.' }),
  'look.body.body': z.enum(['ball', 'jelly', 'slime']).meta({ title: 'Material', description: 'How it lands, settles and breathes: a ball barely settles, jelly softens, slime pools.' }),
  'look.body.texture': z.enum(AGENT_TEXTURES).meta({ title: 'Surface', description: 'Marks drawn on its surface, bending with it. None is plain.' }),
  'look.body.size': z.number().min(0.1).max(0.9).multipleOf(0.01).meta({ title: 'Size', description: 'Its head across, of its nest.' }),
  'look.body.shade': z.number().min(0).max(1).multipleOf(0.01).meta({ title: 'Shade', description: 'How dark its side away from the light is. 0 is flat.' }),
  'look.body.rotate-y': z.number().min(-180).max(180).multipleOf(1).meta({ title: 'Turn', description: 'Turned about its upright, in degrees.' }),
  ...TEMPER,
  ...VOICE,
})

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
  'temper.wiggle': z.number().min(0).max(20).multipleOf(1).meta({ title: 'Wiggle', description: 'How far it wiggles from side to side as it notices the pointer, in degrees; 0 none. A sphere does not show it.' }),
  'temper.sway': z.number().min(0).max(20).multipleOf(1).meta({ title: 'Sway', description: 'How far it sways from side to side at rest, in degrees. A sphere does not show it.' }),
}

/** Its voice: which of the kept voices (@brgv/voice) it makes its sounds in, heard with each expression. A voice is changed on its own page. */
const VOICE = {
  voice: z.enum(Object.keys(VOICES) as [string, ...string[]]).meta({ title: 'Voice', description: 'Which voice it makes its sounds in, by its name in @brgv/voice. Each voice’s settings are on its own page there.' }),
}

const agentItem = (m: CastMember): Item<AgentData> => {
  const data: AgentData = { id: m.id, look: structuredClone(m.look) as CharacterLook, temper: temperamentOf(m.id), doing: 'itself', voice: SPEAKS[m.id] }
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
    { name: 'agents', type: 'readonly { look: CharacterLook; doing: Doing; temper?: Temperament; voice?: Voice; calls?: Partial<Record<Moment, Call>> }[]', required: true, says: 'The agents in the row, in order: each one’s look, what it is doing, its temperament for when it is itself, and its voice and the sounds it makes as things happen to it, for a stage whose sound is on.' },
    { name: 'controls', type: 'Ref<{ express(index, expression, voice?): number; sound(on): void }>', required: false, says: 'Filled with what the stage can be told: express() has one agent make the sound of an expression (hello, happy, curious, laugh…) and gives back how long it takes; sound() turns the sounds they make by themselves on or off. Both only from a press: a browser plays no sound before.' },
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
        { label: 'An expression as it makes it: its notes as data, to play or to draw', code: `import { express } from '@brgv/voice'\nimport { voiceOf } from '@brgv/agents/voice'\n\nconst laugh = express('laugh', voiceOf('${item.id}')!)` },
      ],
  tokens: [],
  source: 'packages/agents/src/react.tsx',
} satisfies Docs]))
