import { test } from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { CALLERS, FUNCTIONS, MODULES, WRITES, functionNamed, menu, routeOf } from '../src/index.ts'
import { BRIEF, RECORD, ROUND, SAMPLES } from './samples.mjs'

const REFUSAL = { ok: false, problems: ['The server could not do it.'] }

test('the menu lists this slice\'s functions, module by module, each in the file of its module', async () => {
  assert.deepEqual(FUNCTIONS.map(f => f.name), [
    'worlds_list', 'worlds_show', 'worlds_create', 'worlds_brief', 'worlds_archive',
    'references_add', 'references_remove',
    'rounds_list', 'rounds_show', 'rounds_save', 'rounds_rename',
    'versions_make', 'versions_list', 'versions_shipping',
    'library_list',
    'elements_register', 'elements_list', 'elements_push', 'elements_show', 'elements_still', 'elements_save', 'elements_saved', 'elements_unsave', 'elements_approve', 'elements_made', 'elements_approved',
    'plans_register', 'plans_show', 'plans_approve',
    'world_still',
    'pictures_show',
    'status_show',
  ])
  assert.deepEqual(Object.keys(MODULES), ['worlds', 'references', 'rounds', 'versions', 'library', 'elements', 'plans', 'stills', 'pictures', 'status'])
  const pkg = (await import('../package.json', { with: { type: 'json' } })).default
  assert.deepEqual(Object.keys(pkg.exports), ['.', ...Object.keys(MODULES).map(name => `./${name}`)], 'one file per server module, exported as @brgv/api/<module>')
  for (const name of Object.keys(MODULES)) {
    const module = await import(`../src/${name}.ts`)
    assert.deepEqual(module.functions, FUNCTIONS.filter(f => f.module === name), name)
  }
  assert.deepEqual(Object.keys(SAMPLES), FUNCTIONS.map(f => f.name), 'every function has its samples')
})

test('every function says what it is, takes one strict object, and answers with ok or a refusal', () => {
  for (const f of FUNCTIONS) {
    assert.match(f.name, /^[a-z]+_[a-z]+$/, `${f.name} is two words, a name every model provider takes`)
    assert.equal(functionNamed(f.name), f)
    assert.ok(f.description.length > 40, f.name)
    assert.ok(f.args instanceof z.ZodObject, `${f.name}: plain Zod, so nestjs-zod builds the server's validation from it`)
    const { args, bad, answer } = SAMPLES[f.name]
    assert.deepEqual(f.args.parse(args), args, f.name)
    for (const each of bad) assert.equal(f.args.safeParse(each).success, false, `${f.name} takes ${JSON.stringify(each)}`)
    assert.equal(f.args.safeParse({ ...args, extra: 1 }).success, false, `${f.name} refuses an argument it does not know`)
    assert.deepEqual(f.answer.parse(answer), answer, f.name)
    assert.deepEqual(f.answer.parse(REFUSAL), REFUSAL, f.name)
    assert.equal(f.answer.safeParse({ ...answer, ok: false }).success, false, `${f.name}: a refusal carries its problems`)
    assert.equal(f.answer.safeParse({ ok: false, problems: [] }).success, false, `${f.name}: a refusal says at least one problem`)
    const { ok, ...rest } = answer
    assert.equal(f.answer.safeParse(rest).success, false, `${f.name}: every answer has ok`)
  }
})

test('every function says whether it is safe to repeat, and why', () => {
  assert.deepEqual(Object.fromEntries(FUNCTIONS.map(f => [f.name, f.safeToRepeat])), {
    worlds_list: true, worlds_show: true, worlds_create: true, worlds_brief: true, worlds_archive: true,
    references_add: true, references_remove: true,
    rounds_list: true, rounds_show: true, rounds_save: true, rounds_rename: true,
    versions_make: true, versions_list: true, versions_shipping: true,
    library_list: true,
    elements_register: true, elements_list: true, elements_push: true, elements_show: true, elements_still: true, elements_save: true, elements_saved: true, elements_unsave: true, elements_approve: true, elements_made: true, elements_approved: true,
    plans_register: true, plans_show: true, plans_approve: true,
    world_still: true,
    pictures_show: true,
    status_show: true,
  })
  for (const f of FUNCTIONS) {
    assert.ok(f.repeat.length > 10 && f.repeat.endsWith('.'), `${f.name} says why`)
    if (f.writes.length === 0) assert.match(f.repeat, /^It only reads/, f.name)
  }
  assert.match(functionNamed('rounds_save').repeat, /The id is the caller's/, 'a retry after a timeout never makes two rounds (W-032)')
})

test('every function says what it writes: parts of the database, or the picture folder', () => {
  assert.deepEqual(Object.keys(WRITES), ['worlds', 'rounds', 'versions', 'elements', 'plans', 'pictures'])
  assert.deepEqual(Object.fromEntries(FUNCTIONS.filter(f => f.writes.length).map(f => [f.name, f.writes])), {
    worlds_create: ['worlds'],
    worlds_brief: ['worlds'],
    worlds_archive: ['worlds'],
    references_add: ['worlds', 'pictures'],
    references_remove: ['worlds'],
    rounds_save: ['rounds', 'pictures'],
    rounds_rename: ['rounds'],
    versions_make: ['versions'],
    versions_shipping: ['versions'],
    elements_register: ['elements'],
    elements_push: ['elements'],
    elements_save: ['elements'],
    elements_unsave: ['elements'],
    elements_approve: ['elements'],
    plans_register: ['plans'],
    plans_approve: ['plans'],
    world_still: ['pictures'],
  })
  assert.equal(FUNCTIONS.some(f => /delete|erase/i.test(f.name)), false, 'nothing is ever deleted, only archived (W-017)')
})

test('every function says who may call it: agents read, ask for stills, make a world, save a round, ship, register and build an element, and register a plan; approving an element or a plan is his; the rest is the owner\'s', () => {
  assert.deepEqual(Object.keys(CALLERS), ['owner', 'agent'])
  for (const f of FUNCTIONS) assert.ok(f.callers.includes('owner'), `${f.name}: Bhargav may call everything`)
  const agents = FUNCTIONS.filter(f => f.callers.includes('agent')).map(f => f.name)
  assert.deepEqual(agents, ['worlds_list', 'worlds_show', 'worlds_create', 'rounds_list', 'rounds_show', 'rounds_save', 'versions_list', 'versions_shipping', 'library_list', 'elements_register', 'elements_list', 'elements_push', 'elements_show', 'elements_still', 'elements_saved', 'elements_made', 'elements_approved', 'plans_register', 'plans_show', 'world_still', 'pictures_show', 'status_show'])
  assert.deepEqual(FUNCTIONS.filter(f => !f.callers.includes('agent')).map(f => f.name), ['worlds_brief', 'worlds_archive', 'references_add', 'references_remove', 'rounds_rename', 'versions_make', 'elements_save', 'elements_unsave', 'elements_approve', 'plans_approve'])
  for (const name of agents) {
    const f = functionNamed(name)
    assert.ok(f.writes.length === 0 || ['worlds_create', 'rounds_save', 'versions_shipping', 'elements_register', 'elements_push', 'plans_register', 'world_still'].includes(name), `${name}: an agent writes only a world, a round, a still, where a version's pull request stands, an element in progress, and a plan for Bhargav to approve`)
  }
})

test('the menu is served as JSON, each function with its arguments and its answer as JSON Schema', () => {
  const served = menu()
  assert.deepEqual(JSON.parse(JSON.stringify(served)), served, 'it is plain JSON, and the same after a round trip')
  assert.deepEqual(menu(), served, 'it reads nothing: the same code gives the same menu')
  assert.deepEqual([served.garden, served.server, served.events], ['brgv', 'brgv.io', []])
  assert.deepEqual(served.caller, { header: 'x-brgv-caller', owner: 'Bhargav' })
  assert.deepEqual(served.functions.map(f => f.name), FUNCTIONS.map(f => f.name))
  for (const f of served.functions) {
    assert.deepEqual(Object.keys(f), ['name', 'module', 'route', 'description', 'arguments', 'answer', 'safeToRepeat', 'repeat', 'writes', 'callers', 'level'])
    assert.equal(f.route, `/${f.name.replace('_', '/')}`)
    assert.equal(f.arguments.type, 'object')
    assert.equal(f.arguments.additionalProperties, false, `${f.name} refuses arguments it does not know`)
    assert.equal(f.answer.anyOf.length, 2, `${f.name} answers with what it made, or a refusal`)
    assert.deepEqual(f.answer.anyOf.map(each => each.properties.ok.const), [true, false])
    assert.equal(f.level, f.callers.includes('agent') ? 'allowed' : 'not possible')
  }
  assert.equal(routeOf(functionNamed('world_still')), '/world/still')
})

test('the JSON Schema says what the Zod says: read back, it takes and refuses the same arguments and answers', () => {
  for (const f of menu().functions) {
    const { args, bad, answer } = SAMPLES[f.name]
    const [takes, gives] = [z.fromJSONSchema(f.arguments), z.fromJSONSchema(f.answer)]
    assert.equal(takes.safeParse(args).success, true, `${f.name} takes its sample`)
    for (const each of bad) assert.equal(takes.safeParse(each).success, false, `${f.name} takes ${JSON.stringify(each)}`)
    assert.equal(takes.safeParse({ ...args, extra: 1 }).success, false, f.name)
    assert.equal(gives.safeParse(answer).success, true, `${f.name} gives its sample`)
    assert.equal(gives.safeParse(REFUSAL).success, true, f.name)
    assert.equal(gives.safeParse({ ok: true }).success, f.answer.anyOf[0].required.length === 1, `${f.name}: an answer needs what it promises`)
  }
})

test('a Brief change says which Brief it started from, and a refusal for a newer one carries it', () => {
  const brief = functionNamed('worlds_brief')
  assert.deepEqual(z.toJSONSchema(brief.args).required, ['world', 'from', 'name', 'description'])
  const stale = { ok: false, problems: ['The Brief was saved from another device since this change started: it is now at revision 4.'], brief: { ...BRIEF, revision: 4 } }
  assert.deepEqual(brief.answer.parse(stale), stale)
  assert.equal(functionNamed('worlds_show').answer.safeParse(stale).success, false, 'only a Brief change is refused with a Brief')
  assert.equal(brief.args.safeParse({ world: 'dunes', from: 3, name: 'Sand sea', description: '', id: 'sand-sea' }).success, false, 'a rename never changes the id')
})

test('a world is made from a name that gives an id, the one rule the JSON Schema cannot say', () => {
  const create = functionNamed('worlds_create')
  assert.equal(create.args.safeParse({ name: '!!!', description: '' }).success, false)
  assert.equal(z.fromJSONSchema(z.toJSONSchema(create.args)).safeParse({ name: '!!!', description: '' }).success, true, 'the server holds this one itself')
  assert.deepEqual(Object.keys(create.args.shape), ['name', 'description'], 'the id is the server\'s to make, from the name')
})

test('a round is saved under an id its caller chose, whole, with or without a still and Check numbers', () => {
  const save = functionNamed('rounds_save')
  const { args } = SAMPLES.rounds_save
  assert.deepEqual(z.toJSONSchema(save.args).required, ['world', 'id', 'name', 'step', 'from', 'record'])
  const full = { ...args, from: null, still: { type: 'image/png', data: 'iVBORw0KGgo=' }, check: { fps: 60, triangles: 131072, device: 'Mac mini' } }
  assert.deepEqual(save.args.parse(full), full, 'the lab sends its still and its numbers')
  assert.deepEqual(save.args.parse(args), args, 'an agent has neither, and the round saves anyway')
  assert.equal(save.args.safeParse({ ...args, savedBy: 'Bhargav' }).success, false, 'who saved it comes from the caller\'s label, not from an argument')
  assert.equal(save.args.safeParse({ ...args, record: { ...RECORD, brief: BRIEF } }).success, false, 'the Brief is not in a round (W-014)')
  const rename = functionNamed('rounds_rename')
  assert.deepEqual(Object.keys(rename.args.shape), ['world', 'round', 'name'], 'only a round\'s name can change')
})

test('a still is asked for a saved round or a bare record, from the top or of one element at one stage', () => {
  const { args, answer } = functionNamed('world_still')
  for (const source of [{ kind: 'round', world: 'dunes', round: ROUND }, { kind: 'record', record: RECORD }]) {
    for (const view of [{ kind: 'top' }, { kind: 'element', at: 0, stage: 'blobs' }]) assert.deepEqual(args.parse({ source, view }), { source, view })
  }
  assert.equal(args.safeParse({ source: { kind: 'round', world: 'dunes', round: ROUND, record: RECORD }, view: { kind: 'top' } }).success, false, 'a round or a record, not both')
  assert.deepEqual(Object.keys(answer.options[0].shape.numbers.shape), ['triangles', 'buildMs', 'frameMs'])
})

test('a version carries the round it came from, where it stands, and its pull request', () => {
  const { answer } = functionNamed('versions_list')
  const version = { world: 'dunes', number: 1, round: ROUND, madeAt: '2026-12-11T09:30:00.000Z', shipping: 'shipped', pullRequest: 'https://github.com/brgv-io/brgv-io/pull/12' }
  assert.deepEqual(answer.parse({ ok: true, versions: [version] }).versions, [version])
  for (const shipping of ['not shipped', 'shipping', 'shipped']) assert.equal(answer.safeParse({ ok: true, versions: [{ ...version, shipping }] }).success, true, shipping)
  assert.equal(answer.safeParse({ ok: true, versions: [{ ...version, pullRequest: 'https://github.com/someone/else/pull/1' }] }).success, false, "only brgv-io's own pull requests")
})

test('an element in progress is registered by a name and one line, and built by sending its code and controls whole', () => {
  const [register, push, show] = [functionNamed('elements_register'), functionNamed('elements_push'), functionNamed('elements_show')]
  assert.deepEqual(Object.keys(register.args.shape), ['name', 'says'], 'the id is the server\'s to make, from the name')
  assert.equal(register.args.safeParse({ name: '!!!', says: 'A block.' }).success, false, 'a name must give an id')
  assert.equal(register.args.safeParse({ name: 'Test block', says: 'One line.\nAnd another.' }).success, false, 'one line')
  const { args } = SAMPLES.elements_push
  assert.deepEqual(z.toJSONSchema(push.args).required, ['element', 'code', 'controls'])
  assert.deepEqual(push.args.parse({ ...args, controls: {} }).controls, {}, 'an element may have no controls')
  const range = args.controls.height
  assert.equal(push.args.safeParse({ ...args, controls: { height: { ...range, value: 9 } } }).success, false, 'a range starts inside itself')
  assert.equal(push.args.safeParse({ ...args, controls: { colour: { title: 'Colour', says: 'Its colour.', options: ['gold', 'gold'] } } }).success, false, 'a pick offers each value once')
  assert.equal(push.args.safeParse({ ...args, code: 'x'.repeat(64 * 1024 + 1) }).success, false, 'the code has a most')
  assert.equal(push.args.safeParse({ ...args, registeredBy: 'Bhargav' }).success, false, 'who sent it comes from the caller\'s label')
  const empty = { ...SAMPLES.elements_show.answer, code: '', controls: {} }
  assert.deepEqual(show.answer.parse(empty), empty, 'before any code is sent')
})

test('an element in progress is drawn at the values its controls start at, or at given ones its controls take', async () => {
  const { valuesOf } = await import('../src/elements.ts')
  const controls = SAMPLES.elements_push.args.controls
  assert.deepEqual(valuesOf(controls), { ok: true, values: { height: 1, colour: 'tile-black' } }, 'a pick starts at its first option')
  assert.deepEqual(valuesOf(controls, { height: 5 }), { ok: true, values: { height: 5, colour: 'tile-black' } })
  assert.deepEqual(valuesOf({}), { ok: true, values: {} })
  assert.deepEqual(valuesOf(controls, { height: 9, colour: 'gold', width: 2 }), { ok: false, problems: [
    'The element has no control "width": its controls are height, colour.',
    'The control "height" takes a number from 1 to 5, not 9.',
    'The control "colour" takes one of tile-black, tile-white, not "gold".',
  ] })
  assert.deepEqual(valuesOf(controls, { height: 'tall' }).problems, ['The control "height" takes a number from 1 to 5, not "tall".'])
  assert.deepEqual(valuesOf({}, { height: 1 }).problems, ['The element has no control "height": it has no controls.'])
  const still = functionNamed('elements_still')
  assert.deepEqual(z.toJSONSchema(still.args).required, ['element'], 'the values are the controls\' own unless given')
  assert.deepEqual(still.writes, [], 'a still of an element in progress is not kept')
})

test('a saved version is a name for values and a look, and its values are held to the controls as they are now', async () => {
  const { fittingValues, savedIdFrom } = await import('../src/elements.ts')
  assert.equal(savedIdFrom('  Wide floor, 10 × 30 '), 'wide-floor-10-30')
  const controls = SAMPLES.elements_push.args.controls
  assert.deepEqual(fittingValues(controls, { height: 3, colour: 'gold', width: 2 }), { height: 3 }, 'a control that is gone, and a value no longer taken, are left out')
  assert.deepEqual(fittingValues({}, { height: 3 }), {})
  const save = functionNamed('elements_save')
  assert.deepEqual(z.toJSONSchema(save.args).required, ['element', 'name'])
  assert.deepEqual(save.callers, ['owner'], 'saving is Bhargav\'s: an agent reads the saved versions and draws them')
})
