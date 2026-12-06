import { test } from 'node:test'
import assert from 'node:assert/strict'
import { problems, withValues } from '@brgv/item'
import * as agents from '../src/package.ts'
import { CAST } from '../src/cast.ts'
import { DOINGS, loopOf, nestOf } from '../src/play.ts'
import { lifeOf } from '../src/life.ts'
import { TEMPERAMENTS } from '../src/temperament.ts'
import { LINES, VOICES, mouthAt, utter } from '../src/voice.ts'
import { checkCharacter } from '../src/agent-body.ts'
import LOOKS from '../src/looks.json' with { type: 'json' }

const g = { cell: 96, gap: 16 }

test('every item keeps the contract: required fields, unique ids, defaults that fit their controls', () => {
  assert.deepEqual(problems(agents), [])
})

test('the six, in Agents.md’s order, then each one', () => {
  assert.deepEqual(CAST.map(m => m.name), ['Bali', 'Kino', 'Zaza', 'Oru', 'Mira', 'Lola'])
  assert.deepEqual(agents.items.map(i => [i.id, i.kind]), [['cast', 'cast'], ...CAST.map(m => [m.id, 'agent'])])
})

test('each look is the one published, unchanged by checking', () => {
  for (const m of CAST) assert.deepEqual(checkCharacter(LOOKS[m.id]), m.look, m.id)
})

test('no two agents share a paint or a shape', () => {
  for (const key of ['paint', 'shape']) assert.equal(new Set(CAST.map(m => m.look.body[key])).size, 6, key)
})

test('every agent can do everything, and every moment of it is drawn', () => {
  for (const m of CAST) for (const doing of DOINGS) {
    const loop = loopOf(m.look, doing, g, 0)
    if (doing === 'still' || doing === 'itself') assert.equal(loop.round, 0)
    else assert.ok(loop.round > 1600, `${m.id} ${doing}`)
    for (const t of [0, 250, 600, 1200, 2400]) {
      const f = loop.at(t)
      assert.ok(f.hidden || f.frame.body.length > 20, `${m.id} ${doing} at ${t}: no outline`)
      assert.doesNotMatch(f.frame.body, /NaN/, `${m.id} ${doing} at ${t}`)
    }
  }
})

test('a control changes one agent’s look, not the cast’s', () => {
  const oru = agents.items.find(i => i.id === 'oru')
  const red = withValues(oru.data, oru.controls.parse({ 'look.body.paint': 'red' }))
  assert.equal(red.look.body.paint, 'red')
  assert.equal(CAST.find(m => m.id === 'oru').look.body.paint, 'blue')
  assert.ok(loopOf(red.look, 'still', g, 0).at(0).m.paint === 'red')
})

// A life stepped at 60 frames a second for `ms`, the pointer where `seen` says at each moment.
function live(id, ms, seen = () => null, temper = TEMPERAMENTS[id]) {
  const life = lifeOf(CAST.find(m => m.id === id).look, temper, g, 0, 1)
  const log = []
  for (let t = 0; t <= ms; t += 1000 / 60) {
    const f = life.step(t, seen(t))
    assert.doesNotMatch(f.frame.body, /NaN/, `${id} at ${Math.round(t)}`)
    log.push({ t, ...life.is(), m: f.m })
  }
  return log
}
const nest = nestOf(g, 0)
const beside = { x: nest.x + 150, y: nest.y }

test('every agent has a temperament of its own, and each control’s default is on its control’s steps', () => {
  assert.deepEqual(Object.keys(TEMPERAMENTS), CAST.map(m => m.id))
  assert.equal(new Set(Object.values(TEMPERAMENTS).map(t => JSON.stringify(t))).size, 6)
  for (const item of agents.items.filter(i => i.kind === 'agent')) assert.deepEqual(item.controls.parse({})['temper.eyeSpeed'], item.data.temper.eyeSpeed)
})

test('left alone, each rests its own way: Kino hops, Zaza glances most, Oru blinks least and never looks away', () => {
  const alone = Object.fromEntries(CAST.map(m => [m.id, live(m.id, 30000)]))
  const end = id => alone[id].at(-1)
  const wandered = id => alone[id].filter(s => Math.abs(s.gaze.x) > 0.3).length
  assert.ok(end('kino').hops >= 3, 'Kino hops')
  for (const id of ['bali', 'zaza', 'oru', 'mira', 'lola']) assert.equal(end(id).hops, 0, `${id} does not hop`)
  assert.ok(end('oru').blinks < end('bali').blinks && end('bali').blinks < end('zaza').blinks, 'blinks: Oru, then Bali, then Zaza')
  assert.equal(wandered('oru'), 0)
  for (const id of ['bali', 'kino', 'mira', 'lola']) assert.ok(wandered('zaza') > wandered(id), `Zaza glances more than ${id}`)
  assert.ok(alone.lola.filter(s => !s.hopping).every(s => s.gaze.y > -0.2) && end('lola').gaze.y > 0.2, 'Lola gazes upward')
  const sways = id => new Set(alone[id].filter(s => !s.hopping).map(s => s.m.rotateZ.toFixed(1))).size
  assert.ok(sways('lola') > 20 && sways('mira') === 1, 'only Lola sways')
})

test('the pointer beside them: Zaza looks at once, Oru after a beat, Kino hops to greet', () => {
  const at = Object.fromEntries(CAST.map(m => [m.id, live(m.id, 4000, t => (t >= 1000 ? beside : null))]))
  const noticed = id => at[id].find(s => s.watching)?.t - 1000
  assert.ok(noticed('zaza') < 40 && noticed('kino') < 40)
  assert.ok(noticed('oru') >= 700 && noticed('oru') < 800)
  assert.ok(noticed('bali') < noticed('mira') && noticed('mira') < noticed('lola') && noticed('lola') < noticed('oru'))
  // Looking right, toward it. Oru, deadpan: one slow blink as it looks, lids lifting a fraction, its head tilting.
  for (const id of ['bali', 'mira']) assert.ok(at[id].at(-1).gaze.x > 0.4, `${id} looks at it`)
  assert.ok(at.oru.at(-1).gaze.x > 0.25, 'Oru looks at it, a little')
  assert.ok(at.oru.at(-1).m.lidOpen > at.oru[30].m.lidOpen + 0.1 && at.oru.at(-1).m.lidOpen < 0.3)
  assert.ok(at.oru.at(-1).m.rotateZ > at.oru[30].m.rotateZ + 7 && at.bali.at(-1).m.rotateZ === at.bali[30].m.rotateZ)
  const first = at.oru.findIndex(s => s.watching)
  assert.equal(at.oru[first].blinks, at.oru[first - 1].blinks + 1)
  assert.ok(at.kino.find(s => s.t > 1000 && s.hopping).t < 1040, 'Kino hops as it notices')
  // Zaza and Lola lose interest and come back; Bali never does.
  for (const id of ['zaza', 'lola']) {
    const long = live(id, 12000, () => beside)
    assert.ok(long.some((s, i) => i > 0 && long[i - 1].watching && !s.watching), `${id} drifts off`)
    assert.ok(long.filter((s, i) => i > 0 && !long[i - 1].watching && s.watching).length >= 2, `${id} comes back`)
  }
  assert.ok(live('bali', 12000, () => beside).slice(30).every(s => s.watching))
})

test('too far away, nobody notices; the same seed lives the same life', () => {
  const far = { x: nest.x + 2000, y: nest.y }
  for (const m of CAST) assert.ok(live(m.id, 3000, () => far).every(s => !s.watching), m.id)
  assert.deepEqual(live('zaza', 5000).map(s => s.gaze), live('zaza', 5000).map(s => s.gaze))
})

test('Oru’s voice: a syllable for each syllable, deep, each sentence dropping at its end, the same every time', () => {
  const v = VOICES.oru
  const u = utter('I have that. From the twelfth.', v)
  assert.equal(u.syllables.length, 6)                                 // I · have · that · From · the · twelfth
  assert.deepEqual(utter(u.text, v), u)
  for (const s of u.syllables) assert.ok(s.from > 50 && s.from < 100 && s.to > 40 && s.ms > 100 && s.f1 < s.f2, JSON.stringify(s))
  // The last syllable of each sentence drops, and is held; the pause after the first is a full stop's.
  const [, , that, from, , twelfth] = u.syllables
  for (const end of [that, twelfth]) assert.ok(end.to < end.from * 0.8 && end.ms > u.syllables[0].ms * 1.5)
  assert.ok(from.at - (that.at + that.ms) >= v.stop)
  assert.ok(Math.abs(u.total - (twelfth.at + twelfth.ms)) < 1e-9 && u.total > 1500 && u.total < 4000)
  // Longer words are longer, a question rises a little, and nothing is said of nothing.
  assert.equal(utter('Remarkable.', v).syllables.length, 4)
  assert.equal(utter('Filed.', v).syllables.length, 1)
  const asked = utter('Again?', v).syllables.at(-1)
  assert.ok(asked.to > asked.from)
  assert.equal(utter('…', v).total, 0)
  for (const line of LINES.oru) assert.ok(utter(line, v).syllables.length >= 5, line)
})

test('saying something, it nods on each syllable and is still between them', () => {
  const v = VOICES.oru, u = utter('I have that.', v)
  assert.equal(mouthAt(u, -1), 0)
  assert.ok(mouthAt(u, u.syllables[1].at + u.syllables[1].ms / 2) > 0.99)
  assert.equal(mouthAt(u, u.total + 1), 0)
  const life = lifeOf(CAST.find(m => m.id === 'oru').look, TEMPERAMENTS.oru, g, 0, 1)
  const rest = life.step(0, null).m.rotateX
  life.say(100, u, v.nod)
  const mid = 100 + u.syllables[0].at + u.syllables[0].ms / 2
  let low = rest
  for (let t = 16; t <= 100 + u.total + 200; t += 16) low = Math.min(low, life.step(t, null).m.rotateX)
  assert.ok(Math.abs(low - (rest - v.nod)) < 0.2, `nods ${rest - low}`)
  assert.ok(mid > 100 && life.step(100 + u.total + 400, null).m.rotateX === rest)
})
