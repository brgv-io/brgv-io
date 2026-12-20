import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { NotNow } from '../src/renderer.ts'
import { AGENT, OWNER, PAGE, png, startServer } from './server.mjs'

/** A stand-in for the renderer: it "draws" what it is asked, notes each call, and can be away, busy, or unable to
 * draw the code. */
const renderer = {
  address: 'a stand-in',
  calls: [],
  down: false,
  busy: undefined,
  cannot: undefined,
  now: 0,
  most: 0,
  async draw(call) {
    if (renderer.down) throw new Error('connect ECONNREFUSED 127.0.0.1:3301')
    if (renderer.busy) throw new NotNow([renderer.busy])
    renderer.calls.push(call)
    renderer.most = Math.max(renderer.most, ++renderer.now)
    await new Promise(done => setTimeout(done, 20))
    renderer.now--
    if (renderer.cannot) return { ok: false, problems: renderer.cannot }
    return { ok: true, picture: png(renderer.calls.length), numbers: { triangles: 12, buildMs: 0.4, frameMs: 0.31 }, backend: 'webgpu', said: ['warning: THREE.Material: a made-up warning.'] }
  },
}

let server
before(async () => (server = await startServer({ renderer })))
after(() => server.close())

const CODE = 'export function draw(scene) {\n  const object = new scene.three.Group()\n  return { object, dispose() {} }\n}\n'
/** The look an element is drawn in unless another is given. */
const STARTS_IN = { family: 'storybook', values: { grain: 0.6, edge: 0.5 } }
const CONTROLS = {
  height: { title: 'Height', says: 'How high the block is, in steps.', value: 1, min: 1, max: 5, step: 1 },
  colour: { title: 'Colour', says: 'The colour of the block.', options: ['tile-black', 'tile-white'] },
  corner: { title: 'Corner', says: 'How round its corners are.', value: 0.1, min: 0, max: 0.5, step: 0.05 },
}

test('an agent registers an element with its name and one line, and the list shows it, in progress and with no code', async () => {
  assert.deepEqual((await server.call('elements_list', {})).body, { ok: true, elements: [] })
  const { status, body } = await server.call('elements_register', { name: '  Test block ', says: 'A block to try the pipeline with.' }, { as: AGENT })
  assert.equal(status, 200)
  assert.deepEqual(body.element, { id: 'test-block', name: 'Test block', says: 'A block to try the pipeline with.', registeredBy: AGENT, registeredAt: body.element.registeredAt, build: 0, changedAt: body.element.registeredAt })
  assert.deepEqual((await server.call('elements_list', {})).body.elements, [body.element])
  assert.deepEqual((await server.call('elements_show', { element: 'test-block' })).body, { ok: true, element: body.element, code: '', controls: {} })
})

test('elements_register is safe to repeat with the same name and line, and refuses a name whose id is taken', async () => {
  const made = await server.call('elements_register', { name: 'Step', says: 'One step up.' }, { as: AGENT })
  assert.deepEqual(await server.call('elements_register', { name: 'Step', says: 'One step up.' }, { as: 'Kino' }), made, 'who registered it first stays')
  const other = await server.call('elements_register', { name: 'Step!', says: 'Another step.' }, { as: AGENT })
  assert.equal(other.status, 409)
  assert.deepEqual(other.body.problems, ['The id step, made from the name "Step!", is taken by the element Step: give the new element another name.'])
  const tile = await server.call('elements_register', { name: 'Tile', says: 'A second tile.' }, { as: AGENT })
  assert.equal(tile.status, 409)
  assert.deepEqual(tile.body.problems, ['The id tile, made from the name "Tile", is the kit\'s own Tile: give the new element another name.'])
})

test('sending code and controls replaces what was sent before, the build goes up by one, and the controls keep their order', async () => {
  await server.call('elements_register', { name: 'Ramp', says: 'A slope from one level to the next.' }, { as: AGENT })
  const first = await server.call('elements_push', { element: 'ramp', code: CODE, controls: {} }, { as: AGENT })
  assert.equal(first.status, 200)
  assert.equal(first.body.element.build, 1)
  assert.ok(first.body.element.changedAt > first.body.element.registeredAt)

  const second = await server.call('elements_push', { element: 'ramp', code: `${CODE}// taller\n`, controls: CONTROLS }, { as: AGENT })
  assert.equal(second.body.element.build, 2)
  const shown = (await server.call('elements_show', { element: 'ramp' })).body
  assert.equal(shown.code, `${CODE}// taller\n`)
  assert.deepEqual(shown.controls, CONTROLS)
  assert.deepEqual(Object.keys(shown.controls), ['height', 'colour', 'corner'], 'the order they were sent in, which is the order they are shown in')
  assert.equal((await server.call('elements_list', {})).body.elements.find(each => each.id === 'ramp').build, 2)
})

test('elements_push is safe to repeat: the same code and controls again change nothing', async () => {
  await server.call('elements_register', { name: 'Post', says: 'A post at a corner.' }, { as: AGENT })
  const sent = await server.call('elements_push', { element: 'post', code: CODE, controls: CONTROLS }, { as: AGENT })
  assert.deepEqual(await server.call('elements_push', { element: 'post', code: CODE, controls: CONTROLS }, { as: AGENT }), sent)
})

test('an element no one registered is refused, and so are controls out of shape', async () => {
  for (const [name, args] of [['elements_show', { element: 'nothing' }], ['elements_push', { element: 'nothing', code: CODE, controls: {} }]]) {
    const { status, body } = await server.call(name, args, { as: AGENT })
    assert.equal(status, 404)
    assert.deepEqual(body.problems, ['No element in progress has the id nothing: elements_list lists them.'])
  }
  const outside = await server.call('elements_push', { element: 'test-block', code: CODE, controls: { height: { ...CONTROLS.height, value: 9 } } }, { as: AGENT })
  assert.equal(outside.status, 400)
  assert.equal((await server.call('elements_show', { element: 'test-block' })).body.element.build, 0, 'nothing was kept')
})

test('a still draws the latest code sent, at the values its controls start at or at given ones, and keeps nothing', async () => {
  await server.call('elements_register', { name: 'Arch', says: 'An arch to walk under.' }, { as: AGENT })
  const none = await server.call('elements_still', { element: 'arch' }, { as: AGENT })
  assert.equal(none.status, 422)
  assert.deepEqual(none.body.problems, ['The element arch has no code yet: elements_push sends it.'])

  const pushed = (await server.call('elements_push', { element: 'arch', code: CODE, controls: CONTROLS }, { as: AGENT })).body.element
  renderer.calls.length = 0
  const { status, body } = await server.call('elements_still', { element: 'arch' }, { as: AGENT })
  assert.equal(status, 200)
  assert.deepEqual(body, { ok: true, element: pushed, values: { height: 1, colour: 'tile-black', corner: 0.1 }, look: STARTS_IN, picture: png(1), numbers: { triangles: 12, buildMs: 0.4, frameMs: 0.31 }, said: ['warning: THREE.Material: a made-up warning.'] })
  assert.deepEqual(renderer.calls, [{ page: PAGE, build: server.stills.drawing, element: { id: 'arch', code: CODE, values: body.values, look: STARTS_IN } }], 'the renderer is handed the code, a value for every control and the look')

  const tall = await server.call('elements_still', { element: 'arch', values: { height: 5, colour: 'tile-white' } }, { as: AGENT })
  assert.deepEqual(tall.body.values, { height: 5, colour: 'tile-white', corner: 0.1 })
  assert.deepEqual(renderer.calls[1].element.values, tall.body.values)
  assert.deepEqual(tall.body.look, STARTS_IN)
  const dressed = await server.call('elements_still', { element: 'arch', look: { family: 'storybook', values: { grain: 0 } } }, { as: AGENT })
  assert.deepEqual(dressed.body.look, { family: 'storybook', values: { ...STARTS_IN.values, grain: 0 } }, 'what is left out is at the value it starts at')
  assert.deepEqual(renderer.calls[2].element.look, dressed.body.look)
  assert.equal(renderer.calls.length, 3, 'the same build again is drawn again: nothing is kept')
  assert.equal((await server.database.query('select count(*)::int as n from stills')).rows[0].n, 0)
  assert.equal((await server.call('elements_show', { element: 'arch' })).body.element.build, pushed.build, 'a still changes nothing')

  const wrong = await server.call('elements_still', { element: 'arch', values: { height: 9, width: 2 } }, { as: AGENT })
  assert.equal(wrong.status, 400)
  assert.deepEqual(wrong.body.problems, ['The element has no control "width": its controls are height, colour, corner.', 'The control "height" takes a number from 1 to 5, not 9.'])
  for (const [look, problem] of [
    [{ family: 'gold' }, 'There is no family "gold": the families are storybook, soft, soaked, lines, points.'],
    [{ family: 'soft', values: { grain: 1 } }, 'The family soft has no control "grain": it has no controls.'],
    [{ family: 'storybook', values: { grain: 2 } }, 'The family storybook\'s control "grain" takes a number from 0 to 1, not 2.'],
  ]) {
    const refused = await server.call('elements_still', { element: 'arch', look }, { as: AGENT })
    assert.deepEqual([refused.status, refused.body.problems], [400, [problem]])
  }
  const missing = await server.call('elements_still', { element: 'nothing' }, { as: AGENT })
  assert.equal(missing.status, 404)
  assert.equal(renderer.calls.length, 3, 'nothing was drawn for what was refused')
})

test('code the renderer cannot draw is refused as the code\'s own failure, in the page\'s words; a renderer that is away or busy is said so', async () => {
  renderer.cannot = ["The element's draw failed: THREE.BoxGeometri is not a constructor", 'Said while it drew: error: a made-up error.']
  const failed = await server.call('elements_still', { element: 'arch' }, { as: AGENT })
  assert.equal(failed.status, 422)
  assert.deepEqual(failed.body.problems, renderer.cannot)
  renderer.cannot = undefined

  renderer.busy = 'The renderer has 20 pictures waiting already: ask again in a moment.'
  const busy = await server.call('elements_still', { element: 'arch' }, { as: AGENT })
  assert.equal(busy.status, 503)
  assert.deepEqual(busy.body.problems, [renderer.busy])
  renderer.busy = undefined

  renderer.down = true
  const down = await server.call('elements_still', { element: 'arch' }, { as: AGENT })
  assert.equal(down.status, 503)
  assert.match(down.body.problems[0], /^The still renderer cannot be reached at a stand-in \(connect ECONNREFUSED/)
  renderer.down = false
  assert.equal((await server.call('elements_still', { element: 'arch' }, { as: AGENT })).status, 200)
})

test('stills of elements are drawn one at a time, in the line a world\'s stills wait in', async () => {
  renderer.most = 0
  const drawn = await Promise.all([1, 2, 3].map(height => server.call('elements_still', { element: 'arch', values: { height } }, { as: AGENT })))
  assert.deepEqual(drawn.map(each => each.status), [200, 200, 200])
  assert.equal(renderer.most, 1)
})

test('Bhargav saves an element at its values and look under a name, and the list shows it; saving under the name again saves over it', async () => {
  const OWNER = 'Bhargav'
  assert.deepEqual((await server.call('elements_saved', { element: 'arch' }, { as: AGENT })).body, { ok: true, saved: [] })
  const first = await server.call('elements_save', { element: 'arch', name: ' Tall and white ', values: { height: 5, colour: 'tile-white' }, look: { family: 'soft' } }, { as: OWNER })
  assert.equal(first.status, 200)
  assert.deepEqual({ ...first.body.saved, savedAt: '' }, { id: 'tall-and-white', name: 'Tall and white', values: { height: 5, colour: 'tile-white', corner: 0.1 }, look: { family: 'soft', values: {} }, savedBy: OWNER, savedAt: '' })
  const plain = (await server.call('elements_save', { element: 'arch', name: 'Plain' }, { as: OWNER })).body.saved
  assert.deepEqual([plain.values, plain.look], [{ height: 1, colour: 'tile-black', corner: 0.1 }, STARTS_IN], 'left out, each control is at its start, in the family an element starts in')
  const over = (await server.call('elements_save', { element: 'arch', name: 'tall and white!', values: { height: 2 } }, { as: OWNER })).body.saved
  assert.deepEqual([over.id, over.name, over.values.height, over.look], ['tall-and-white', 'tall and white!', 2, STARTS_IN])
  assert.deepEqual((await server.call('elements_saved', { element: 'arch' }, { as: AGENT })).body.saved, [over, plain], 'one saved over keeps its place')

  const agent = await server.call('elements_save', { element: 'arch', name: 'Mine' }, { as: AGENT })
  assert.equal(agent.status, 403, 'saving is the owner\'s')
  for (const [args, problem] of [
    [{ element: 'arch', name: 'Wrong', values: { height: 9 } }, 'The control "height" takes a number from 1 to 5, not 9.'],
    [{ element: 'arch', name: 'Wrong', look: { family: 'neon' } }, 'There is no family "neon": the families are storybook, soft, soaked, lines, points.'],
    [{ element: 'nothing', name: 'Wrong' }, "No element has the id nothing: it is not one of the kit's, and elements_list lists the ones in progress."],
  ]) assert.deepEqual((await server.call('elements_save', args, { as: OWNER })).body.problems, [problem])
})

test('an element of the kit has saved versions too, of its look alone', async () => {
  const saved = await server.call('elements_save', { element: 'tile', name: 'Glowing', look: { family: 'lines' } }, { as: 'Bhargav' })
  assert.deepEqual([saved.status, saved.body.saved.values, saved.body.saved.look], [200, {}, { family: 'lines', values: {} }])
  assert.deepEqual((await server.call('elements_saved', { element: 'tile' })).body.saved, [saved.body.saved])
  assert.deepEqual((await server.call('elements_save', { element: 'tile', name: 'Wide', values: { width: 3 } }, { as: 'Bhargav' })).body.problems, ['The element has no control "width": it has no controls.'])
})

test('a still draws a saved version, with what the call gives in place of its own, and leaves out a value that no longer fits', async () => {
  const before = renderer.calls.length
  const drawn = await server.call('elements_still', { element: 'arch', saved: 'tall-and-white' }, { as: AGENT })
  assert.deepEqual([drawn.status, drawn.body.values, drawn.body.look], [200, { height: 2, colour: 'tile-black', corner: 0.1 }, STARTS_IN])
  const mixed = await server.call('elements_still', { element: 'arch', saved: 'tall-and-white', values: { corner: 0.5 }, look: { family: 'points' } }, { as: AGENT })
  assert.deepEqual([mixed.body.values, mixed.body.look], [{ height: 2, colour: 'tile-black', corner: 0.5 }, { family: 'points', values: {} }])
  assert.equal(renderer.calls.length, before + 2)
  const none = await server.call('elements_still', { element: 'arch', saved: 'wide' }, { as: AGENT })
  assert.deepEqual([none.status, none.body.problems], [404, ['The element arch has no saved version wide: elements_saved lists them.']])

  // The agent changes the controls: height now stops at 1, so the saved 2 no longer fits and is left out.
  await server.call('elements_push', { element: 'arch', code: `${CODE}// short\n`, controls: { ...CONTROLS, height: { ...CONTROLS.height, max: 1 } } }, { as: AGENT })
  const after = await server.call('elements_still', { element: 'arch', saved: 'tall-and-white' }, { as: AGENT })
  assert.deepEqual([after.status, after.body.values.height], [200, 1])
  assert.equal((await server.call('elements_saved', { element: 'arch' })).body.saved[0].values.height, 2, 'the list still says what was saved')
})

test('a saved version put away leaves the list and is not deleted, and its name can be saved again', async () => {
  const OWNER = 'Bhargav'
  const left = await server.call('elements_unsave', { element: 'arch', saved: 'plain' }, { as: OWNER })
  assert.deepEqual([left.status, left.body.saved.map(each => each.id)], [200, ['tall-and-white']])
  assert.deepEqual(await server.call('elements_unsave', { element: 'arch', saved: 'plain' }, { as: OWNER }), left, 'safe to repeat')
  assert.equal((await server.call('elements_unsave', { element: 'arch', saved: 'never' }, { as: OWNER })).status, 404)
  assert.equal((await server.call('elements_unsave', { element: 'arch', saved: 'tall-and-white' }, { as: AGENT })).status, 403)
  assert.equal((await server.database.query("select count(*)::int as n from element_saves where element = 'arch'")).rows[0].n, 2, 'both rows stay')
  await server.call('elements_save', { element: 'arch', name: 'Plain' }, { as: OWNER })
  assert.deepEqual((await server.call('elements_saved', { element: 'arch' })).body.saved.map(each => each.id), ['tall-and-white', 'plain'])
  await assert.rejects(server.database.query("delete from element_saves where element = 'arch'"), /Nothing is deleted from element_saves/)
})

test('nothing is deleted from elements, and an element keeps its id and who registered it', async () => {
  await assert.rejects(server.database.query("delete from elements where id = 'test-block'"), /Nothing is deleted from elements/)
  await assert.rejects(server.database.query("update elements set registered_by = 'Someone' where id = 'test-block'"), /An element keeps its id/)
  await assert.rejects(server.database.query("update elements set build = build - 1 where id = 'ramp'"), /its build only goes up/)
})

test('Bhargav approves a build, and it is made: its code and controls are kept whole, with who approved it and when', async () => {
  await server.call('elements_register', { name: 'Lamp', says: 'A lamp post.' }, { as: AGENT })
  const empty = await server.call('elements_approve', { element: 'lamp', build: 1 })
  assert.deepEqual([empty.status, empty.body.problems], [422, ['The element Lamp has no code yet: there is no build to approve.']])
  await server.call('elements_push', { element: 'lamp', code: CODE, controls: CONTROLS }, { as: AGENT })
  assert.deepEqual((await server.call('elements_made', {})).body, { ok: true, made: [] })

  const agent = await server.call('elements_approve', { element: 'lamp', build: 1 }, { as: AGENT })
  assert.deepEqual([agent.status, agent.body.problems], [403, [`${AGENT} may not call elements_approve: only ${OWNER} does that, in the lab.`]])
  const ahead = await server.call('elements_approve', { element: 'lamp', build: 2 })
  assert.deepEqual([ahead.status, ahead.body.problems], [404, ['The element Lamp has no build 2: its latest is build 1.']])
  const nothing = await server.call('elements_approve', { element: 'nothing', build: 1 })
  assert.equal(nothing.status, 404)

  const { status, body } = await server.call('elements_approve', { element: 'lamp', build: 1 })
  assert.equal(status, 200)
  assert.deepEqual(body.made, { id: 'lamp', name: 'Lamp', says: 'A lamp post.', build: 1, approvedBy: OWNER, approvedAt: body.made.approvedAt })
  assert.deepEqual(await server.call('elements_approve', { element: 'lamp', build: 1 }), { status, body }, 'approved once, at the time it was first approved')
  assert.deepEqual((await server.call('elements_made', {}, { as: AGENT })).body.made, [body.made])
  const whole = (await server.call('elements_approved', { element: 'lamp' }, { as: AGENT })).body
  assert.deepEqual(whole, { ok: true, made: body.made, code: CODE, controls: CONTROLS })
  assert.deepEqual(Object.keys(whole.controls), ['height', 'colour', 'corner'], 'the order they were sent in')
  assert.equal((await server.call('elements_list', {})).body.elements.find(each => each.id === 'lamp').build, 1, 'the element itself is as it was')
})

test('a newer build is in progress while the approved one stays made, until Bhargav approves the newer one; nothing is overwritten', async () => {
  await server.call('elements_register', { name: 'Bench', says: 'A park bench.' }, { as: AGENT })
  await server.call('elements_push', { element: 'bench', code: CODE, controls: {} }, { as: AGENT })
  const first = (await server.call('elements_approve', { element: 'bench', build: 1 })).body.made
  await server.call('elements_push', { element: 'bench', code: `${CODE}// longer\n`, controls: CONTROLS }, { as: AGENT })

  assert.equal((await server.call('elements_list', {})).body.elements.find(each => each.id === 'bench').build, 2)
  assert.deepEqual((await server.call('elements_made', {})).body.made.find(each => each.id === 'bench'), first)
  assert.deepEqual((await server.call('elements_approved', { element: 'bench' })).body, { ok: true, made: first, code: CODE, controls: {} }, 'the made build is the approved one, not the latest')
  assert.deepEqual((await server.call('elements_approve', { element: 'bench', build: 1 })).body.made, first, 'the build already made is safe to approve again')

  await server.call('elements_push', { element: 'bench', code: `${CODE}// longer still\n`, controls: CONTROLS }, { as: AGENT })
  const stale = await server.call('elements_approve', { element: 'bench', build: 2 })
  assert.deepEqual([stale.status, stale.body.problems], [409, ['A newer build of Bench was sent since build 2: it is build 3 now. Look at the newer build, then approve that one.']])

  const second = (await server.call('elements_approve', { element: 'bench', build: 3 })).body.made
  assert.equal(second.build, 3)
  assert.deepEqual((await server.call('elements_approved', { element: 'bench' })).body.code, `${CODE}// longer still\n`)
  const kept = (await server.database.query("select build, code from element_approvals where element = 'bench' order by seq")).rows
  assert.deepEqual(kept, [{ build: 1, code: CODE }, { build: 3, code: `${CODE}// longer still\n` }], 'both approvals are kept')
  const made = (await server.call('elements_made', {})).body.made.map(each => each.id)
  assert.deepEqual(made, ['lamp', 'bench'], 'the one registered first first, each once')
})

test('an element not made yet has no approved build to show', async () => {
  await server.call('elements_register', { name: 'Gate', says: 'A garden gate.' }, { as: AGENT })
  const none = await server.call('elements_approved', { element: 'gate' }, { as: AGENT })
  assert.deepEqual([none.status, none.body.problems], [404, ['The element Gate is not made yet: Bhargav approves a build of it on its page in the lab.']])
})
