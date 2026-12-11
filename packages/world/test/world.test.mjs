import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Brief, PictureName, STEPS, WorldId, firstLine, stepLine, worldIdFrom } from '../src/index.ts'

test("a world's id is made from its first name: lower case words and dashes", () => {
  assert.equal(worldIdFrom('Salt flats'), 'salt-flats')
  assert.equal(worldIdFrom('Dunes'), 'dunes')
  assert.equal(worldIdFrom('  Café  №2 — the Élan!  '), 'cafe-no2-the-elan', 'accents go, and what is left that is not a letter or a digit becomes a dash')
  assert.deepEqual(['Straße', 'Ørsted', 'Æon'].map(worldIdFrom), ['strasse', 'orsted', 'aeon'], 'a letter with no accent to lose is spelled out')
  assert.equal(worldIdFrom('!!!'), '', 'a name with no letter or digit makes no id')
  assert.ok(worldIdFrom('a'.repeat(70) + ' b').length <= 64)
  for (const name of ['Salt flats', 'Dunes', 'x '.repeat(60)]) assert.ok(WorldId.safeParse(worldIdFrom(name)).success, name)
  for (const id of ['', 'Salt-Flats', 'salt flats', '-dunes', 'dunes-', 'salt--flats']) assert.equal(WorldId.safeParse(id).success, false, id)
})

test('a Brief is a name, a description and reference pictures by name', () => {
  const picture = `${'ab'.repeat(32)}.png`
  const brief = { name: 'Dunes', description: 'A field of dunes at dusk.\nThe home world.', references: [picture] }
  assert.deepEqual(Brief.parse(brief), brief)
  assert.equal(Brief.safeParse({ ...brief, name: '   ' }).success, false, 'a world has a name')
  assert.equal(Brief.safeParse({ ...brief, description: '' }).success, true, 'a description may be empty')
  assert.equal(Brief.safeParse({ ...brief, references: [picture, picture] }).success, false, 'a picture is listed once')
  assert.equal(firstLine(brief.description), 'A field of dunes at dusk.')
  assert.equal(firstLine(''), '')
  for (const name of ['dunes.png', `${'ab'.repeat(32)}.gif`, `${'AB'.repeat(32)}.png`, `../${'ab'.repeat(32)}.png`]) assert.equal(PictureName.safeParse(name).success, false, name)
})

test('a world is built in five steps, and says how far it is', () => {
  assert.deepEqual(STEPS.map(step => step.value), ['brief', 'terrain', 'stations', 'path', 'camera'])
  assert.equal(stepLine('terrain'), 'Step 2 of 5 · Terrain')
  assert.equal(stepLine('camera'), 'Step 5 of 5 · Camera')
  assert.equal(stepLine('weather'), 'weather', 'a step it does not know is shown by its name')
})
