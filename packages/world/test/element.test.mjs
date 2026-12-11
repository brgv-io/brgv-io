import { test } from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { fieldsOf, problems as itemProblems, withValues } from '@brgv/item'
import { LAYERS, Listed, PLACES, elementProblems, find, isPruned, itemOf, libraryProblems, listOf, placed, settingsOf, versionsOf } from '../src/index.ts'
import { DUNES, DUNES_V1, DUNES_V2, DUNES_V3, LAMP, LIBRARY, RINGS, SAND, SKY } from './library.ts'

const control = (title = 'N', description = 'How many.') => z.number().min(0).max(9).multipleOf(1).meta({ title, description })

test('an element can go in Terrain, at a station or on the path, and shapes the land, covers it, stands things on it or fills the air', () => {
  assert.deepEqual(Object.keys(PLACES), ['terrain', 'station', 'path'])
  assert.deepEqual(Object.keys(LAYERS), ['shape', 'cover', 'things', 'air'])
})

test('the made-up elements keep the contract', () => {
  for (const version of [DUNES_V3, DUNES, SAND, SKY, LAMP, RINGS]) assert.deepEqual(elementProblems(version), [], version.name)
  assert.deepEqual(libraryProblems(LIBRARY), [])
})

test("an element's settings are its schema's leaves, by path, and each belongs to one stage", () => {
  assert.deepEqual(settingsOf(DUNES).map(setting => setting.path), ['blobs.count', 'blobs.seed', 'crests.height', 'crests.shape'])
  assert.deepEqual(DUNES.stages.map(stage => [stage.value, stage.controls]), [['blobs', ['blobs.count', 'blobs.seed']], ['crests', ['crests.height', 'crests.shape']]])
})

test('the contract check names what is wrong with who an element is, where it goes and what it needs and gives', () => {
  assert.deepEqual(elementProblems({ ...SKY, id: 'The Sky', says: 'A sky. It is big.', places: [], gives: ['weather'], needs: ['shape', 'shape'] }), [
    'Sky v1: the id must be lower case words and dashes, such as dunes.',
    'Sky v1: says must be one sentence on what it is.',
    'Sky v1: it must say where it can go: one or more of terrain, station, path.',
    'Sky v1: "weather" is not something an element gives the land: shape, cover, things, air.',
    'Sky v1: it says what it needs before it with the same one twice.',
  ])
  assert.deepEqual(elementProblems({ ...SKY, name: '', version: 0, gives: [] }), [
    'The element "sky": the name is missing.',
    'The element "sky": the version must be a whole number, 1 or more.',
    'The element "sky": it must say what it gives the land: one or more of shape, cover, things, air.',
  ])
})

test('the contract check holds settings to controls: a strict object whose every leaf has a range and a step or a list, a title and a says', () => {
  const settings = z.object({
    plain: z.number().meta({ title: 'Plain', description: 'A number with no range.' }),
    whole: z.number().int().min(0).max(9).meta({ title: 'Whole', description: 'A number with no step.' }),
    on: z.boolean().meta({ title: 'On', description: 'Not a control.' }),
    bare: z.number().min(0).max(9).multipleOf(1),
    wordy: control('Wordy', 'One. Two. Three.'),
    inner: z.object({ n: control() }),
  })
  const stages = [{ value: 'all', title: 'All', says: 'Everything at once.', controls: ['plain', 'whole', 'on', 'bare', 'wordy', 'inner.n'] }]
  assert.deepEqual(elementProblems({ ...SKY, settings, defaults: { plain: 1, whole: 1, on: true, bare: 1, wordy: 1, inner: { n: 1 } }, stages }), [
    'Sky v1: its settings must be a strict object, so a setting it does not have is refused.',
    'Sky v1: its settings at "inner" must be a strict object, so a setting it does not have is refused.',
    'Sky v1: the setting "plain" must be a number with a range and a step, or one of a list.',
    'Sky v1: the setting "whole" must be a number with a range and a step, or one of a list.',
    'Sky v1: the setting "on" must be a number with a range and a step, or one of a list.',
    'Sky v1: the setting "on" needs a title.',
    'Sky v1: the setting "on" needs a says of one or two sentences.',
    'Sky v1: the setting "bare" needs a title.',
    'Sky v1: the setting "bare" needs a says of one or two sentences.',
    'Sky v1: the setting "wordy" needs a says of one or two sentences.',
  ])
  assert.deepEqual(elementProblems({ ...SKY, settings: { light: 1 } }).slice(0, 1), ['Sky v1: its settings must be a Zod object.'])
})

test('the contract check holds the defaults to the settings', () => {
  assert.deepEqual(elementProblems({ ...SKY, defaults: { light: { strength: 9 }, haze: 1 } }), [
    'Sky v1\'s default for "light.strength" must be at most 3.',
    'Sky v1\'s defaults hold "haze", which is not one of its settings.',
  ])
  assert.deepEqual(elementProblems({ ...SKY, defaults: {} }), ['Sky v1\'s default for "light" is missing.'])
})

test('the contract check holds the stages: at least one, each named once with a title and a says, and every setting in exactly one', () => {
  assert.deepEqual(elementProblems({ ...DUNES, stages: [] }), ['Dunes v4: it needs its stages, at least one.'])
  assert.deepEqual(elementProblems({ ...SKY, stages: [null, ...SKY.stages] }), ['Sky v1: each of its stages must be an object: a value, a title, a says and its settings.'])
  const [blobs, crests] = DUNES.stages
  assert.deepEqual(elementProblems({ ...DUNES, stages: [{ ...blobs, title: '' }, { ...crests, value: 'blobs', controls: ['crests.height', 'blobs.seed', 'wind'] }] }), [
    'Dunes v4: the stage "blobs" is there twice.',
    'Dunes v4: the stage "blobs" needs a title and a one-line says.',
    'Dunes v4: the stage "blobs" lists "wind", which is not one of its settings.',
    'Dunes v4: the setting "blobs.seed" must belong to exactly one stage.',
    'Dunes v4: the setting "crests.shape" must belong to exactly one stage.',
  ])
})

test('a stage may set the same settings for each of several slots, one at a time: its pick names each slot\'s settings, and they count as the stage\'s', () => {
  const [rings, land] = RINGS.stages
  assert.deepEqual(settingsOf(RINGS).map(setting => setting.path), ['rings.count', 'rings.seeds.1', 'rings.seeds.2', 'rings.seeds.3', 'height'])
  assert.deepEqual(Object.keys(rings.pick.slots), ['1', '2', '3'])
  const picked = pick => elementProblems({ ...RINGS, stages: [{ ...rings, pick }, land] })
  assert.deepEqual(picked(undefined).slice(0, 1), ['Rings v1: the setting "rings.seeds.1" must belong to exactly one stage.'], 'without the pick, the slots\' settings belong to no stage')
  assert.deepEqual(picked('seeds'), [
    'Rings v1: the stage "rings" has a pick that is not an object: a title, a says and its slots.',
    'Rings v1: the setting "rings.seeds.1" must belong to exactly one stage.',
    'Rings v1: the setting "rings.seeds.2" must belong to exactly one stage.',
    'Rings v1: the setting "rings.seeds.3" must belong to exactly one stage.',
  ])
  assert.deepEqual(picked({ title: '', says: 'One. Two. Three.', slots: { 1: ['rings.seeds.1'] } }), [
    'Rings v1: the stage "rings" has a pick with no title.',
    'Rings v1: the stage "rings" has a pick that needs a says of one or two sentences.',
    'Rings v1: the stage "rings" has a pick with fewer than two slots: a pick chooses one of several.',
    'Rings v1: the setting "rings.seeds.2" must belong to exactly one stage.',
    'Rings v1: the setting "rings.seeds.3" must belong to exactly one stage.',
  ])
  assert.deepEqual(picked({ ...rings.pick, slots: { 1: ['rings.seeds.1', 'rings.count'], 'ring 2': ['rings.seeds.2'], 3: ['rings.seeds.3', 'wind'], 4: [] } }), [
    'Rings v1: the stage "rings" lists "wind" in its slot "3", which is not one of its settings.',
    'Rings v1: the stage "rings" has a slot "4" with no settings.',
    'Rings v1: the stage "rings" has a slot "ring 2", which must be named in letters and digits only.',
    'Rings v1: the setting "rings.count" must belong to exactly one stage.',
  ])
})

test('the picker is the viewer\'s: an element\'s item has it as a control beside the settings, and no record holds it', () => {
  const item = itemOf(RINGS)
  assert.deepEqual(item.data, { element: 'rings', version: 1, stage: 'rings', picked: { rings: '1' }, settings: RINGS.defaults })
  assert.deepEqual(item.steps.steps[0].pick, { control: 'picked.rings', controls: { 1: ['settings.rings.seeds.1'], 2: ['settings.rings.seeds.2'], 3: ['settings.rings.seeds.3'] } })
  assert.equal('pick' in item.steps.steps[1], false)
  const fields = Object.fromEntries(fieldsOf(item.controls).map(field => [field.path, field]))
  assert.deepEqual(fields['picked.rings'], { path: 'picked.rings', title: 'Ring', says: "Which ring's seed is being set.", type: 'select', options: ['1', '2', '3'], default: '1' })
  assert.deepEqual(itemProblems({ name: 'made-up', says: 'A made-up library.', icon: 'box', levels: ['kind'], sections: { element: { says: 'Every made-up element.' } }, items: [item] }), [])
  assert.equal(RINGS.settings.safeParse({ ...RINGS.defaults, picked: { rings: '2' } }).success, false, 'a record that carried a picker would be refused')
  assert.deepEqual(Object.keys(placed(RINGS)), ['element', 'version', 'settings'])
  const [listed] = listOf([RINGS])
  assert.deepEqual(listed.stages[0].pick, RINGS.stages[0].pick)
  assert.deepEqual(Listed.parse(listed), listed)
})

test('the contract check holds how it is made, where its drawing is, and its conversion step: none for v1, one for every version after', () => {
  assert.deepEqual(elementProblems({ ...SKY, make: undefined }), ['Sky v1: it needs make: how it is made from its settings and the land so far.'])
  assert.deepEqual(elementProblems({ ...SKY, drawing: undefined }), ['Sky v1: it needs drawing: where its drawing is, to load when it is drawn.'])
  assert.deepEqual(elementProblems({ ...SKY, from: previous => previous }), ['Sky v1: a first version has no conversion step.'])
  assert.deepEqual(elementProblems({ ...DUNES, from: undefined }), ["Dunes v4: it needs its conversion step, from: v3's settings in, its own out."])
})

test('every version of an element stays in the library, whole or pruned, and pruning keeps the conversion step', () => {
  assert.deepEqual(versionsOf(LIBRARY, 'dunes').map(version => [version.version, isPruned(version)]), [[1, true], [2, true], [3, false], [4, false]])
  assert.equal(find(LIBRARY, 'dunes', 4), DUNES)
  assert.equal(find(LIBRARY, 'dunes', 5), undefined)
  assert.equal(typeof DUNES_V2.from, 'function')
  assert.deepEqual(libraryProblems([DUNES_V1, DUNES]), [
    'Dunes v2 is missing from the library: every version up to the latest (v4) stays in it, whole or pruned.',
    'Dunes v3 is missing from the library: every version up to the latest (v4) stays in it, whole or pruned.',
  ])
  assert.deepEqual(libraryProblems([DUNES_V1, { ...DUNES_V2, from: undefined }, DUNES_V3, DUNES, DUNES]), [
    'Dunes v2 was pruned without its conversion step: pruning removes the drawing code and keeps that.',
    'Dunes v4 is in the library twice.',
  ])
  assert.deepEqual(libraryProblems([DUNES_V1, DUNES_V2]), ['Dunes v2 is the latest and is pruned: the latest version of an element is never pruned.'])
  assert.deepEqual(libraryProblems([{ ...SKY, says: '' }]), ['Sky v1: says must be one sentence on what it is.'])
  assert.deepEqual(libraryProblems([{ id: 'Old Dunes', name: '', version: 1.5, pruned: true }]), [
    'The pruned element "Old Dunes": the id must be lower case words and dashes, such as dunes.',
    'The pruned element "Old Dunes": the name is missing.',
    'The pruned element "Old Dunes": the version must be a whole number, 1 or more.',
  ])
})

test('an element version is a swatch item: its settings are the controls, its stages the steps, and it keeps the item contract', () => {
  const item = itemOf(DUNES)
  assert.deepEqual([item.id, item.name, item.kind, item.says], ['dunes/v4', 'Dunes v4', 'element', DUNES.says])
  assert.deepEqual(item.data, { element: 'dunes', version: 4, stage: 'blobs', settings: DUNES.defaults })
  assert.deepEqual(item.steps.control, 'stage')
  assert.deepEqual(item.steps.steps.map(step => [step.value, step.title, step.controls]), [
    ['blobs', 'Blobs', ['settings.blobs.count', 'settings.blobs.seed']],
    ['crests', 'Crests', ['settings.crests.height', 'settings.crests.shape']],
  ])
  const fields = Object.fromEntries(fieldsOf(item.controls).map(field => [field.path, field]))
  assert.deepEqual(Object.keys(fields), ['stage', 'settings.blobs.count', 'settings.blobs.seed', 'settings.crests.height', 'settings.crests.shape'])
  assert.deepEqual(fields.stage.options, ['blobs', 'crests'])
  assert.deepEqual(fields['settings.blobs.count'], { path: 'settings.blobs.count', title: 'Blobs', says: 'How many blobs there are, one inside the next.', type: 'number', min: 1, max: 6, step: 1, default: 3 })
  assert.deepEqual(withValues(item.data, { stage: 'crests', 'settings.crests.height': 20 }), { element: 'dunes', version: 4, stage: 'crests', settings: { ...DUNES.defaults, crests: { height: 20, shape: 'rows' } } })
  const pkg = { name: 'made-up', says: 'A made-up library.', icon: 'box', levels: ['kind'], sections: { element: { says: 'Every made-up element.' } }, items: [DUNES_V3, DUNES, SAND, SKY, LAMP].map(itemOf) }
  assert.deepEqual(itemProblems(pkg), [])
})

test('the library is listed in plain values: each version with its stages and its settings as JSON Schema, a pruned one by name alone', () => {
  const listed = listOf(LIBRARY)
  assert.deepEqual(listed.map(each => `${each.id} v${each.version}${each.pruned ? ' pruned' : ''}`), ['dunes v1 pruned', 'dunes v2 pruned', 'dunes v3', 'dunes v4', 'sand v1', 'sky v1', 'lamp v1'])
  for (const each of listed) assert.deepEqual(Listed.parse(each), each)
  assert.deepEqual(listed[0], { id: 'dunes', name: 'Dunes', version: 1, pruned: true })
  const dunes = listed[3]
  assert.deepEqual([dunes.places, dunes.needs, dunes.gives], [['terrain'], [], ['shape']])
  assert.deepEqual(dunes.defaults, DUNES.defaults)
  assert.deepEqual(dunes.settings.properties.blobs.properties.count, { type: 'number', minimum: 1, maximum: 6, multipleOf: 1, title: 'Blobs', description: 'How many blobs there are, one inside the next.' })
  assert.deepEqual(JSON.parse(JSON.stringify(listed)), listed, 'nothing in it but plain values')
})
