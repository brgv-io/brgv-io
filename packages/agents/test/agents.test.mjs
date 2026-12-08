import { test } from 'node:test'
import assert from 'node:assert/strict'
import { problems, withValues } from '@brgv/item'
import * as agents from '../src/package.ts'
import { CAST } from '../src/cast.ts'
import { DOINGS, loopOf, nestOf } from '../src/play.ts'
import { lifeOf } from '../src/life.ts'
import { TEMPERAMENTS } from '../src/temperament.ts'
import { readFileSync } from 'node:fs'
import { CALLS, LINES, MOODS, VOICES, inMood, mouthAt, utter, wordAt } from '../src/voice.ts'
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
// Close by: inside a cell of its nest, where Bali, who lets you come close (2026-12-08), notices it.
const near = { x: nest.x + 80, y: nest.y }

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
  assert.ok(noticed('mira') < noticed('lola') && noticed('lola') < noticed('oru'))
  // Bali lets it come close: beside, it does not notice; near, at once.
  assert.ok(at.bali.every(s => !s.watching), 'Bali does not notice it beside')
  const close = live('bali', 4000, t => (t >= 1000 ? near : null))
  assert.ok(close.find(s => s.watching)?.t - 1000 < 200 && close.at(-1).gaze.x > 0.4, 'Bali notices it near, at once, and looks at it')
  // Looking right, toward it. Oru, deadpan: one slow blink as it looks, lids lifting a fraction, its head tilting.
  assert.ok(at.mira.at(-1).gaze.x > 0.4, 'mira looks at it')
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
  assert.ok(live('bali', 12000, () => near).slice(30).every(s => s.watching))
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

test('every agent has a voice of its own, in the order of pitch and of pace CHARACTERS.md gives', () => {
  assert.deepEqual(Object.keys(VOICES), CAST.map(m => m.id))
  assert.deepEqual(Object.keys(LINES), CAST.map(m => m.id))
  const by = key => Object.keys(VOICES).sort((a, b) => VOICES[a][key] - VOICES[b][key])
  assert.deepEqual(by('pitch'), ['oru', 'bali', 'mira', 'kino', 'lola', 'zaza'])
  assert.deepEqual(by('rate'), ['lola', 'mira', 'bali', 'oru', 'kino', 'zaza'])
  assert.equal(new Set(Object.values(VOICES).map(v => `${v.soft}/${v.hollow}`)).size, 6, 'no two share a throat')
  for (const m of CAST) {
    assert.equal(LINES[m.id][0], m.voice, `${m.id}: its first line is its line in the cast`)
    for (const line of LINES[m.id]) for (const mood of MOODS) {
      const u = utter(line, VOICES[m.id], mood)
      assert.ok(u.syllables.length >= 4 && u.total > 500, `${m.id}: ${line}`)
      for (const s of u.syllables) {
        for (const [k, v] of Object.entries(s)) assert.ok(k === 'onset' || Number.isFinite(v), `${m.id} ${mood} ${k}`)
        assert.ok(s.ms > 30 && s.from > 30 && s.to > 30 && s.from < 2500 && s.to < 2500 && s.gain > 0 && s.gain <= 1 && s.lead >= 0 && s.lead <= s.ms, `${m.id} ${mood}: ${JSON.stringify(s)}`)
      }
    }
  }
})

test('a word is the same tune in every line, and its consonants open it: a stop, a hiss, a hum, a glide', () => {
  const v = { ...VOICES.bali, fall: 0 }
  const zaza = line => {
    const u = utter(line, v), i = u.words.findIndex(w => w.text === 'Zaza')
    const from = u.syllables.filter(s => s.at >= u.words[i].at && s.at < u.words[i].at + u.words[i].ms).map(s => s.from)
    assert.equal(from.length, 2)
    return from
  }
  assert.deepEqual(zaza('Good question. Let us ask Zaza now.'), zaza('Zaza found it, I think.'))
  assert.deepEqual(utter('Tom sees me well, I owe you.', v).syllables.map(s => s.onset), ['stop', 'hiss', 'hum', 'glide', 'none', 'none', 'glide'])
  // A glide and a hum open from somewhere else than their vowel, and take some of its time; a plain one does not.
  const [tom, , me, well, i] = utter('Tom sees me well, I owe you.', v).syllables
  assert.ok(me.g1 < me.f1 && me.lead > 20 && (well.g1 !== well.f1 || well.g2 !== well.f2) && well.lead > 20)
  assert.ok(tom.lead === 0 && i.lead === 0 && i.g1 === i.f1 && i.g2 === i.f2)
})

test('sound-words are sounds: hm and mm hummed, shh only breath, and letters held are held', () => {
  const v = VOICES.mira
  const [hm] = utter('Hm.', v).syllables, [mm] = utter('Mm.', v).syllables, [mmm] = utter('Mmm.', v).syllables
  const [oh] = utter('Oh.', v).syllables, [oooh] = utter('Oooh.', v).syllables, [shh] = utter('Shh.', v).syllables
  assert.ok(hm.onset === 'hiss' && mm.onset === 'none' && hm.f1 === mm.f1 && mm.f1 < oh.f1 && mm.gain < oh.gain, 'a hum is a shut mouth, quieter')
  assert.ok(shh.onset === 'hiss' && shh.lead === shh.ms && hm.lead < hm.ms, 'shh is breath all through')
  assert.ok(mmm.ms > mm.ms * 1.2 && oooh.ms > oh.ms * 1.3)
  assert.equal(utter('Mhm.', v).syllables.length, 2)
})

test('punctuation is heard, and small words go by for a voice that stresses', () => {
  const v = VOICES.kino
  const first = line => utter(line, v).syllables[0], last = line => utter(line, v).syllables.at(-1)
  assert.ok(first('Bigger!').from > first('Bigger.').from * 1.2 && first('Bigger!').gain > first('Bigger.').gain)
  assert.ok(last('Bigger?').to > last('Bigger?').from && last('Bigger.').to < last('Bigger.').from)
  const gap = line => { const [a, b] = utter(line, v).syllables; return b.at - (a.at + a.ms) }
  assert.ok(gap('Wait… no.') > gap('Wait, no.') && gap('Wait, no.') > gap('Wait no.') && gap('Wait. No.') > gap('Wait, no.'))
  const [open, the, door] = utter('Open the door now.', v).syllables.slice(1)
  assert.ok(the.ms < door.ms * 0.85 && the.gain < door.gain * 0.8 && open.ms > 0)
  // Oru gives every word nearly the same weight: that is the deadpan.
  const [, , its, dry] = utter('Open the door now.', VOICES.oru).syllables
  assert.ok(its.ms > dry.ms * 0.9 && its.gain > dry.gain * 0.9)
})

test('a mood bends a voice as far as it lets it: Kino cannot hide one, Oru hardly moves', () => {
  for (const m of CAST) assert.deepEqual(inMood(VOICES[m.id], 'plain'), VOICES[m.id], m.id)
  const mid = (id, mood) => { const u = utter(LINES[id][2], VOICES[id], mood); return { hz: u.syllables.reduce((n, s) => n + Math.log2(s.from), 0) / u.syllables.length, ms: u.total } }
  for (const id of ['bali', 'kino', 'zaza', 'mira', 'lola']) {
    assert.ok(mid(id, 'excited').hz > mid(id, 'plain').hz && mid(id, 'plain').hz > mid(id, 'sorry').hz, `${id}: higher excited, lower sorry`)
    assert.ok(mid(id, 'excited').ms < mid(id, 'plain').ms && mid(id, 'plain').ms < mid(id, 'sorry').ms, `${id}: faster excited, slower sorry`)
  }
  const moves = id => (mid(id, 'excited').hz - mid(id, 'sorry').hz) * 12
  assert.ok(moves('oru') < 1.5 && moves('kino') > 6 && moves('kino') > moves('zaza') && moves('zaza') > moves('bali'), `${moves('oru')} ${moves('kino')}`)
  // Curious, a sentence ends higher than it would; unsure, it is quieter and its full stop barely drops.
  const end = mood => utter('It is a door.', VOICES.zaza, mood).syllables.at(-1)
  assert.ok(end('curious').to > end('plain').to && end('unsure').gain < end('plain').gain && end('unsure').from / end('unsure').to < end('plain').from / end('plain').to)
})

test('each word has its time, for a caption that follows the voice', () => {
  const u = utter('Found something. Two things, actually.', VOICES.zaza)
  assert.deepEqual(u.words.map(w => w.text), ['Found', 'something', 'Two', 'things', 'actually'])
  for (let i = 1; i < u.words.length; i++) assert.ok(u.words[i].at >= u.words[i - 1].at + u.words[i - 1].ms)
  assert.equal(wordAt(u, -1), -1)
  assert.equal(wordAt(u, u.words[1].at + 1), 1)
  assert.equal(wordAt(u, u.words[2].at - 1), 1)
  assert.equal(wordAt(u, u.total + 1000), 4)
  // An apostrophe of either kind is inside its word: "it’s" is one syllable, not "it" and a hiss.
  for (const line of ['Then it’s good.', "Then it's good."]) assert.deepEqual(utter(line, VOICES.mira).words.map(w => w.text), line.slice(0, -1).split(' '))
  assert.equal(utter(LINES.mira[0], VOICES.mira).syllables.length, 7)
})

test('small sounds: each one a sound in its agent’s voice, only for what its temperament does, as a life reports it', () => {
  for (const [id, calls] of Object.entries(CALLS)) {
    const t = TEMPERAMENTS[id]
    for (const [moment, call] of Object.entries(calls)) {
      const u = utter(call.text, VOICES[id], call.mood)
      assert.ok(u.syllables.length >= 1 && u.syllables.length <= 2 && u.total < 1200 && call.odds > 0 && call.odds <= 1, `${id} ${moment}`)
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
  assert.deepEqual(happens('bali', 12000, t => (t >= 1000 ? near : null)).map(([moment]) => moment), ['notice'])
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
    for (const line of LINES[m.id]) assert.ok(section.includes(`“${line}”`) || section.includes(`"${line}"`), `${m.id}: ${line}`)
    for (const call of Object.values(CALLS[m.id])) assert.ok(section.includes(`"${call.text}"`), `${m.id}: ${call.text}`)
    for (const part of ['What it wants:', 'How it carries itself.', 'How it sounds.', 'Its small sounds.', 'Never:']) assert.ok(section.includes(`**${part}**`), `${m.id}: ${part}`)
  })
})
