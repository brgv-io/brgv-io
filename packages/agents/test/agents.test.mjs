import { test } from 'node:test'
import assert from 'node:assert/strict'
import { problems, withValues } from '@brgv/item'
import * as agents from '../src/package.ts'
import { CAST } from '../src/cast.ts'
import { DOINGS, loopOf, nestOf } from '../src/play.ts'
import { lifeOf } from '../src/life.ts'
import { TEMPERAMENTS } from '../src/temperament.ts'
import { readFileSync } from 'node:fs'
import { EXPRESSIONS, VOICES as KEPT, express, mouthAt, reachOf } from '@brgv/voice'
import { CALLS, SPEAKS, voiceOf } from '../src/voice.ts'
import { checkCharacter } from '../src/agent-body.ts'
import LOOKS from '../src/looks.json' with { type: 'json' }

const g = { cell: 96, gap: 16 }
// Each agent's voice, by its id: the one of @brgv/voice's it names.
const VOICES = Object.fromEntries(CAST.map(m => [m.id, voiceOf(m.id)]))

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
  for (const id of ['bali', 'kino', 'mira']) assert.ok(wandered('zaza') > wandered(id), `Zaza glances more than ${id}`)
  // Lola's looks to the side are long ones, so it spends the most time looking away, but Zaza looks away most often.
  const glances = id => alone[id].filter((s, i, all) => i > 0 && Math.abs(s.gaze.x) > 0.3 && Math.abs(all[i - 1].gaze.x) <= 0.3).length
  assert.ok(wandered('lola') > wandered('bali') && wandered('lola') > wandered('mira'), 'Lola looks out of the corners of its eyes')
  assert.ok(glances('zaza') > glances('lola') * 1.5, `Zaza glances more often than Lola: ${glances('zaza')} to ${glances('lola')}`)
  const sways = id => new Set(alone[id].filter(s => !s.hopping).map(s => s.m.rotateZ.toFixed(1))).size
  assert.ok(sways('lola') > 20 && sways('mira') === 1, 'only Lola lolls from side to side')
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
  // Lola, cheeky: as it notices, a wiggle, side to side and then still; it does not perk up. Nobody else wiggles.
  const leans = (id, from, to) => at[id].filter(s => s.t >= from && s.t < to).map(s => s.m.rotateZ)
  const seenAt = 1000 + noticed('lola')
  assert.ok(Math.max(...leans('lola', seenAt, seenAt + 1200)) - Math.min(...leans('lola', seenAt, seenAt + 1200)) > 10, 'Lola wiggles as it notices')
  assert.ok(Math.max(...leans('lola', 0, seenAt)) - Math.min(...leans('lola', 0, seenAt)) < 7, 'and only lolls before')
  assert.equal(at.lola.at(-1).m.lidOpen, at.lola[30].m.lidOpen)
  assert.ok(at.lola.find(s => s.watching && s.t > seenAt + 1500).gaze.x > 0.8, 'and stares straight at it')
  for (const id of ['bali', 'kino', 'zaza', 'oru', 'mira']) assert.equal(TEMPERAMENTS[id].wiggle, 0, id)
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

test('Oru’s sounds: deep, the same every time, and hardly moving whatever it means', () => {
  const v = VOICES.oru
  for (const e of EXPRESSIONS) {
    const u = express(e, v)
    assert.deepEqual(express(e, v), u)
    for (const s of u.syllables) assert.ok(s.from > 50 && s.from < 110 && s.to > 40 && s.f1 < s.f2, `${e}: ${JSON.stringify(s)}`)
  }
  const hz = express('excited', v).syllables.flatMap(s => [s.from, s.to])
  assert.ok(12 * Math.log2(Math.max(...hz) / Math.min(...hz)) < 4, 'excited Oru is nearly the same Oru')
})

test('making a sound, it nods on each note and is still between them', () => {
  const v = VOICES.oru, u = express('laugh', v)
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

test('every agent has a voice of its own, in the orders of pitch, of pace and of how its sounds end CHARACTERS.md gives', () => {
  assert.deepEqual(Object.keys(VOICES), CAST.map(m => m.id))
  const by = key => Object.keys(VOICES).sort((a, b) => VOICES[a][key] - VOICES[b][key])
  assert.deepEqual(by('pitch'), ['oru', 'bali', 'lola', 'mira', 'kino', 'zaza'])
  assert.deepEqual(by('rate'), ['lola', 'mira', 'bali', 'oru', 'kino', 'zaza'])
  assert.deepEqual(by('tail'), ['oru', 'kino', 'zaza', 'bali', 'mira', 'lola'])
  assert.equal(new Set(Object.values(VOICES).map(v => `${v.soft}/${v.hollow}`)).size, 6, 'no two share a throat')
})

test('an expression shows as far as each lets it: Kino most, Oru hardly; Lola too comfortable to be moved far', () => {
  const reach = Object.fromEntries(CAST.map(m => [m.id, reachOf(VOICES[m.id])]))
  assert.deepEqual(Object.keys(reach).sort((a, b) => reach[a] - reach[b]), ['oru', 'mira', 'lola', 'bali', 'zaza', 'kino'])
  assert.ok(reach.oru < 0.35 && reach.kino > 1.3)
})

test('its sounds by itself: each an expression in its own voice, only for what its temperament does, as a life reports it', () => {
  for (const [id, calls] of Object.entries(CALLS)) {
    const t = TEMPERAMENTS[id]
    for (const [moment, call] of Object.entries(calls)) {
      const u = express(call.expression, VOICES[id])
      assert.ok(EXPRESSIONS.includes(call.expression) && u.total < 1200 && call.odds > 0 && call.odds <= 1, `${id} ${moment}`)
      assert.ok(moment !== 'greet' || t.greets, `${id} does not greet`)
      assert.ok(moment !== 'hop' || t.hopEvery > 0, `${id} does not hop`)
      assert.ok(moment !== 'drift' || t.attention > 0, `${id} does not drift`)
    }
  }
  // What happens to each with the pointer beside it from the first second, in order, and when.
  const happens = (id, ms, seen = t => (t >= 1000 ? beside : null)) => {
    const life = lifeOf(CAST.find(m => m.id === id).look, TEMPERAMENTS[id], g, 0, 1)
    const log = []
    for (let t = 0; t <= ms; t += 1000 / 60) {
      life.step(t, seen(t))
      for (const moment of life.happened()) log.push([moment, Math.round(t)])
    }
    assert.deepEqual(life.happened(), [])
    return log
  }
  const [[first, at], ...rest] = happens('oru', 6000)
  assert.ok(first === 'notice' && at >= 1700 && at < 1800 && rest.length === 0, 'Oru notices once, after its beat')
  assert.equal(happens('kino', 1200)[0][0], 'greet')
  const zaza = happens('zaza', 12000).map(([moment]) => moment)
  assert.deepEqual(zaza.slice(0, 3), ['notice', 'drift', 'notice'])
  assert.deepEqual(happens('bali', 12000).map(([moment]) => moment), ['notice'])
  assert.ok(happens('kino', 30000, () => null).filter(([moment]) => moment === 'hop').length >= 3)
})

test('CHARACTERS.md says who each one is, in the words the cast and the voices use', () => {
  const page = readFileSync(new URL('../CHARACTERS.md', import.meta.url), 'utf8')
  const sections = page.split(/^### /m).slice(1)
  assert.deepEqual(sections.map(s => s.split('\n')[0]), CAST.map(m => `${m.name}, the ${m.role}`))
  CAST.forEach((m, i) => {
    const section = sections[i].split(/^## /m)[0].replace(/\s+/g, ' ')
    assert.ok(section.includes(`*${m.for}*`), `${m.id}: what it is for`)
    const who = section.match(/\*\*Who it is: ([^*]+)\*\*/)?.[1] ?? ''
    for (const word of m.words) assert.ok(who.includes(word), `${m.id}: ${word}`)
    for (const call of Object.values(CALLS[m.id])) assert.ok(section.includes(`*${call.expression}*`), `${m.id}: ${call.expression}`)
    for (const part of ['What it wants:', 'How it carries itself.', 'How it sounds.', 'Its small sounds.', 'Never:']) assert.ok(section.includes(`**${part}**`), `${m.id}: ${part}`)
  })
})
test('each agent names one of @brgv/voice’s voices, and its page can give it any other', () => {
  for (const m of CAST) assert.ok(KEPT[SPEAKS[m.id]] && voiceOf(m.id) === KEPT[SPEAKS[m.id]], m.id)
  assert.equal(voiceOf('nobody'), undefined)
  const lola = agents.items.find(i => i.id === 'lola')
  assert.equal(lola.data.voice, 'lola')
  assert.equal(withValues(lola.data, lola.controls.parse({ voice: 'alto' })).voice, 'alto')
  assert.throws(() => lola.controls.parse({ voice: 'no such voice' }))
})

test('an action once: done one time, each in the row a little after the one before, then it sits for good', () => {
  const look = CAST[0].look
  const again = loopOf(look, 'jump', g, 0, 1600, 0), once = loopOf(look, 'jump', g, 0, 1600, 0, true), later = loopOf(look, 'jump', g, 1, 1600, 380, true)
  const sat = loopOf(look, 'still', g, 0)
  const moved = (loop, t) => { const [f, still] = [loop.at(t), sat.at(t)]; return JSON.stringify([f.m, f.shift, f.cut ?? null]) !== JSON.stringify([still.m, still.shift, still.cut ?? null]) }
  const during = [...Array(40).keys()].map(i => i * 50).find(t => moved(again, t))
  assert.ok(during !== undefined && moved(once, during), 'the one time is the same as a round of the loop')
  assert.ok(moved(again, during + again.round) && !moved(once, during + again.round), 'a round later only the loop is at it again')
  for (const t of [again.round * 3, again.round * 10 + during]) assert.ok(!moved(once, t))
  assert.deepEqual(later.at(0).m, loopOf(look, 'still', g, 1).at(0).m, 'the next along has not begun')
  assert.notDeepEqual(later.at(380 + during).m, loopOf(look, 'still', g, 1).at(380 + during).m, 'and then it has')
})
