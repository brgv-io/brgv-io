import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fieldsOf, problems, withValues } from '@brgv/item'
import * as voice from '../src/package.ts'
import { MOODS, inMood } from '../src/voice.ts'
import { EXPRESSIONS, GESTURES, express, reachOf } from '../src/express.ts'
import { KEPT, NAME, PLAIN, SETTINGS, VOICES, checkVoice } from '../src/voices.ts'

const BOOK = JSON.parse(readFileSync(new URL('../voices.json', import.meta.url), 'utf8'))

test('every item keeps the contract, and there is one for each kept voice, under its group', () => {
  assert.deepEqual(problems(voice), [])
  assert.deepEqual(voice.items.map(i => i.id), Object.keys(BOOK))
  for (const item of voice.items) {
    assert.equal(item.kind, 'voice')
    assert.equal(item.group, BOOK[item.id].group)
    assert.deepEqual(fieldsOf(item.controls).map(f => f.path), ['expression', ...SETTINGS.map(s => `voice.${s.key}`)])
  }
  for (const name of ['bali', 'kino', 'zaza', 'oru', 'mira', 'lola']) assert.equal(KEPT[name].group, 'The cast')
  for (const name of ['bass', 'tenor', 'alto', 'soprano', 'child']) assert.equal(KEPT[name].group, 'Starting points')
})

test('a voice is every setting and nothing else, each within its range and on its steps, as the file has it', () => {
  assert.deepEqual(Object.keys(PLAIN).sort(), SETTINGS.map(s => s.key).sort())
  assert.deepEqual(checkVoice(PLAIN), PLAIN)
  for (const [name, kept] of Object.entries(BOOK)) {
    assert.ok(NAME.test(name), name)
    assert.deepEqual(checkVoice(kept.voice), kept.voice, `${name}: the file holds it as it is checked`)
    assert.deepEqual(VOICES[name], kept.voice)
    assert.ok(kept.says && !('line' in kept), name)
  }
  // From anywhere: too far is brought back, off a step is put on one, missing is plain, and anything else is dropped.
  const odd = checkVoice({ pitch: 9000, rate: -3, hold: 0.8249, nose: 'a lot', extra: 1 })
  assert.deepEqual([odd.pitch, odd.rate, odd.hold, odd.nose, odd.range, 'extra' in odd], [600, 2, 0.82, PLAIN.nose, PLAIN.range, false])
  assert.deepEqual(checkVoice(null), PLAIN)
  for (const bad of ['', 'Lola', '9lives', 'a b', '__proto__', 'x'.repeat(40)]) assert.ok(!NAME.test(bad), bad)
})

test('the starting points climb from a deep voice to a small one: higher, and a smaller mouth', () => {
  const up = ['bass', 'tenor', 'alto', 'soprano', 'child'].map(n => VOICES[n])
  for (let i = 1; i < up.length; i++) assert.ok(up[i].pitch > up[i - 1].pitch && up[i].mouth > up[i - 1].mouth, String(i))
  assert.ok(VOICES.alto.pitch >= 190 && VOICES.alto.pitch <= 230 && VOICES.soprano.pitch >= 250 && VOICES.soprano.pitch <= 300)
})

test('a control changes the voice a page speaks in, not the kept one, and every mood is a voice', () => {
  const alto = voice.items.find(i => i.id === 'alto')
  const higher = withValues(alto.data, alto.controls.parse({ 'voice.pitch': 240 }))
  assert.equal(higher.voice.pitch, 240)
  assert.equal(VOICES.alto.pitch, BOOK.alto.voice.pitch)
  for (const name of Object.keys(VOICES)) for (const mood of MOODS) {
    const v = inMood(VOICES[name], mood)
    for (const [k, n] of Object.entries(v)) assert.ok(Number.isFinite(n), `${name} ${mood} ${k}`)
  }
})

test('every voice makes every expression: a few short notes, each one sound, within reach of the ear', () => {
  for (const [name, v] of Object.entries(VOICES)) for (const e of EXPRESSIONS) {
    const u = express(e, v)
    assert.ok(u.syllables.length === GESTURES[e].notes.length && u.total > 150 && u.total < 2500, `${name} ${e}: ${u.total}`)
    assert.deepEqual(u.words, [{ text: e, at: 0, ms: u.total }])
    for (const s of u.syllables) {
      for (const [k, n] of Object.entries(s)) assert.ok(k === 'onset' || Number.isFinite(n), `${name} ${e} ${k}`)
      assert.ok(s.ms >= 40 && s.from > 30 && s.to > 30 && s.from < 2500 && s.to < 2500 && s.gain > 0 && s.gain <= 1 && s.lead >= 0 && s.lead <= s.ms, `${name} ${e}: ${JSON.stringify(s)}`)
    }
    for (let i = 1; i < u.syllables.length; i++) assert.ok(u.syllables[i].at >= u.syllables[i - 1].at + u.syllables[i - 1].ms - 1e-9, `${name} ${e}: in order`)
  }
})

test('an expression is the same gesture in every voice, moved as far as the voice lets a mood show', () => {
  const span = (e, v) => { const hz = express(e, v).syllables.flatMap(s => [s.from, s.to]); return 12 * Math.log2(Math.max(...hz) / Math.min(...hz)) }
  assert.ok(reachOf(VOICES.oru) < 0.35 && reachOf(VOICES.kino) > 1.3)
  assert.ok(span('excited', VOICES.kino) > 3 * span('excited', VOICES.oru), 'Kino’s excited leaps; Oru’s hardly lifts')
  // The shape is kept: excited climbs, sad falls, curious rises, laugh steps down.
  for (const v of Object.values(VOICES)) {
    const ex = express('excited', v).syllables, sad = express('sad', v).syllables[0], cu = express('curious', v).syllables[0], la = express('laugh', v).syllables
    assert.ok(ex[2].to > ex[0].from && sad.to < sad.from && cu.to > cu.from && la[3].from < la[0].from)
  }
  // A slow voice makes it slower, a deep one deeper, and a sad sound is longer than a surprised one.
  assert.ok(express('hello', VOICES.lola).total > express('hello', VOICES.kino).total)
  assert.ok(express('hello', VOICES.oru).syllables[0].from < express('hello', VOICES.zaza).syllables[0].from / 3)
  for (const v of Object.values(VOICES)) assert.ok(express('sad', v).total > express('surprised', v).total)
})

test('seed 1 is the gesture as written; another seed moves it a little, the same way every time', () => {
  const v = VOICES.mira
  assert.deepEqual(express('laugh', v), express('laugh', v, 1))
  assert.deepEqual(express('laugh', v, 5), express('laugh', v, 5))
  assert.notDeepEqual(express('laugh', v, 5), express('laugh', v, 1))
  const ratio = express('laugh', v, 5).total / express('laugh', v).total
  assert.ok(ratio > 0.9 && ratio < 1.1, String(ratio))
  // Breath is only breath: a surprise breathes in, and annoyed puffs out.
  const [intake] = express('surprised', v).syllables, puff = express('annoyed', v).syllables[1]
  for (const s of [intake, puff]) assert.ok(s.onset === 'hiss' && s.lead === s.ms && s.tail === 0)
})
