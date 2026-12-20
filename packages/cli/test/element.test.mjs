/* The element commands, run as an agent runs them, on a checkout in a temporary folder (BRGV_ROOT), against a stand-in
   for brgv.io's server: it keeps elements in memory and answers as the menu says. The real server is tried in
   apps/server's tests. */
import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CALLER_HEADER, functionNamed, routeOf } from '@brgv/api'
import { elementIdFrom, valuesOf } from '@brgv/api/elements'
import { prepare, starter, typeProblems } from '../src/commands/element.ts'
import { textOf } from '../src/text.ts'

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url))
const WHEN = '2026-12-16T09:00:00.000Z'

/** A made-up PNG, as the renderer's picture. */
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('a block')])

/** brgv.io's server, standing in: elements_register, elements_push and elements_still, with what each was sent. A
 * still "draws" the same picture each time, says what `said` holds, and refuses code that holds the word broken. */
function standIn() {
  const s = { elements: new Map(), made: [], sent: [], callers: [], said: [] }
  const card = ({ code, controls, ...element }) => element
  const answers = {
    elements_register: ({ name, says }, caller) => {
      const id = elementIdFrom(name)
      const there = s.elements.get(id)
      if (there && (there.name !== name || there.says !== says)) return [409, { ok: false, problems: [`The id ${id}, made from the name "${name}", is taken by the element ${there.name}: give the new element another name.`] }]
      if (!there) s.elements.set(id, { id, name, says, registeredBy: caller, registeredAt: WHEN, build: 0, changedAt: WHEN, code: '', controls: {} })
      return { ok: true, element: card(s.elements.get(id)) }
    },
    elements_push: ({ element, code, controls }) => {
      const there = s.elements.get(element)
      if (!there) return [404, { ok: false, problems: [`No element in progress has the id ${element}: elements_list lists them.`] }]
      if (there.code !== code || JSON.stringify(there.controls) !== JSON.stringify(controls)) Object.assign(there, { code, controls, build: there.build + 1 })
      return { ok: true, element: card(there) }
    },
    elements_show: ({ element }) => {
      const there = s.elements.get(element)
      if (!there) return [404, { ok: false, problems: [`No element in progress has the id ${element}: elements_list lists them.`] }]
      return { ok: true, element: card(there), code: there.code, controls: there.controls }
    },
    elements_made: () => ({ ok: true, made: s.made }),
    elements_still: ({ element, values, look }) => {
      const there = s.elements.get(element)
      if (!there) return [404, { ok: false, problems: [`No element in progress has the id ${element}: elements_list lists them.`] }]
      if (!there.code) return [422, { ok: false, problems: [`The element ${element} has no code yet: elements_push sends it.`] }]
      const held = valuesOf(there.controls, values)
      if (!held.ok) return [400, held]
      if (there.code.includes('broken')) return [422, { ok: false, problems: ["The element's draw failed: broken is not defined"] }]
      return { ok: true, element: card(there), values: held.values, look: { family: look?.family ?? 'storybook', values: look?.values ?? {} }, picture: { type: 'image/png', data: PNG.toString('base64') }, numbers: { triangles: 12, buildMs: 0.4, frameMs: 0.31 }, said: s.said }
    },
  }
  const server = createServer((request, response) => {
    let body = ''
    request.on('data', chunk => (body += chunk))
    request.on('end', () => {
      const name = Object.keys(answers).find(n => routeOf({ name: n }) === request.url)
      const args = JSON.parse(body)
      const caller = request.headers[CALLER_HEADER]
      s.sent.push({ name, args })
      s.callers.push(caller)
      assert.ok(functionNamed(name).args.safeParse(args).success, `${name}'s arguments fit the menu: ${body}`)
      const answered = answers[name](args, caller)
      const [status, answer] = Array.isArray(answered) ? answered : [200, answered]
      response.writeHead(status, { 'content-type': 'application/json' })
      response.end(JSON.stringify(answer))
    })
  })
  return { s, server }
}

let root
let stand
let address
before(async () => {
  root = mkdtempSync(join(tmpdir(), 'brgv-element-'))
  stand = standIn()
  await new Promise(done => stand.server.listen(0, '127.0.0.1', done))
  address = `http://127.0.0.1:${stand.server.address().port}`
})
after(() => {
  stand.server.close()
  rmSync(root, { recursive: true, force: true })
})

/** Runs brgv as an agent runs it, with --json, and reads its answer. Not spawnSync: the stand-in answers in this process. */
function brgv(args, env = {}) {
  return new Promise(done => {
    const child = spawn(process.execPath, [MAIN, ...args, '--json'], { env: { ...process.env, BRGV_ROOT: root, BRGV_SERVER: address, BRGV_CALLER: '', ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    child.stdout.on('data', chunk => (out += chunk))
    child.stderr.on('data', chunk => (err += chunk))
    child.on('close', code => done({ code, answer: out ? JSON.parse(out) : undefined, stderr: err }))
  })
}

const FILE = '.brgv/elements/test-block.ts'
const BLOCK = `import type { ColourOf, Drawn, Scene3D } from '@brgv/loom'

export const controls = {
  height: { title: 'Height', says: 'How high the block is, in metres.', value: 0.2, min: 0.2, max: 2, step: 0.2 },
  colour: { title: 'Colour', says: 'The colour of the block.', options: ['tile-black', 'tile-white'] },
}

export function draw(scene: Scene3D, values: Record<string, number | string>, colourOf: ColourOf): Drawn {
  const THREE = scene.three
  const object = new THREE.Group()
  const height: number = Number(values.height)
  object.scale.z = height
  return { object, dispose() { object.removeFromParent() } }
}
`

test('element register registers the element under the agent\'s name, and writes its starter file where git ignores it', async () => {
  const { code, answer, stderr } = await brgv(['element', 'register', 'Test block', 'A block to try the pipeline with.'])
  assert.equal(code, 0, JSON.stringify(answer) + stderr)
  assert.deepEqual(answer, { ok: true, changed: true, element: { id: 'test-block', name: 'Test block', says: 'A block to try the pipeline with.', registeredBy: 'Claude Code', registeredAt: WHEN, build: 0, changedAt: WHEN }, file: FILE, page: '#/world-lab/elements/test-block' })
  assert.equal(readFileSync(join(root, FILE), 'utf8'), starter(answer.element))
  assert.match(readFileSync(join(root, '.brgv/.gitignore'), 'utf8'), /^\*$/m)
  assert.deepEqual(stand.s.sent.at(-1), { name: 'elements_register', args: { name: 'Test block', says: 'A block to try the pipeline with.' } })
})

test('element register is safe to repeat and never writes over the file; a name whose id is taken is refused', async () => {
  writeFileSync(join(root, FILE), BLOCK)
  const again = await brgv(['element', 'register', 'Test block', 'A block to try the pipeline with.'], { BRGV_CALLER: 'Kino' })
  assert.deepEqual([again.code, again.answer.changed, again.answer.element.registeredBy], [0, false, 'Claude Code'])
  assert.equal(readFileSync(join(root, FILE), 'utf8'), BLOCK, 'the work in the file stays')
  const other = await brgv(['element', 'register', 'Test  Block!', 'Another block.'])
  assert.deepEqual([other.code, other.answer.problems], [1, ['The id test-block, made from the name "Test  Block!", is taken by the element Test block: give the new element another name.']])
  const bad = await brgv(['element', 'register', '!!!', 'A block.'])
  assert.deepEqual([bad.code, bad.answer.problems], [2, ['The argument "name" must hold a letter or a digit, to make the element\'s id from.']])
  assert.equal((await brgv(['element', 'register', 'Test block'])).answer.problems[0], 'brgv element register needs "says".')
})

test('element push sends the file as one JavaScript module, its types taken out, with its controls in order', async () => {
  const { code, answer, stderr } = await brgv(['element', 'push', 'test-block'])
  assert.equal(code, 0, JSON.stringify(answer) + stderr)
  assert.equal(stderr, '', 'nothing is warned of')
  const sent = stand.s.sent.at(-1)
  assert.equal(sent.name, 'elements_push')
  assert.equal(sent.args.element, 'test-block')
  assert.deepEqual(Object.keys(sent.args.controls), ['height', 'colour'])
  assert.equal(sent.args.code.includes('import'), false, 'the type import is gone')
  assert.equal(sent.args.code.includes(': Scene3D'), false)
  assert.match(sent.args.code, /export function draw\(scene, values, colourOf\) \{/)
  assert.equal(typeof (await import(`data:text/javascript;base64,${Buffer.from(sent.args.code).toString('base64')}`)).draw, 'function', 'what is sent loads as a module')
  assert.deepEqual([answer.element.build, answer.controls, answer.file, answer.page, answer.bytes], [1, ['height', 'colour'], FILE, '#/world-lab/elements/test-block', Buffer.byteLength(sent.args.code)])
  assert.equal((await brgv(['element', 'push', 'test-block'])).answer.element.build, 1, 'the same file again changes nothing')
})

test('element push refuses a file that is not there, and an element the server does not know', async () => {
  const none = await brgv(['element', 'push', 'ramp'])
  assert.deepEqual([none.code, none.answer.problems], [1, ['There is no .brgv/elements/ramp.ts here: brgv element register "<name>" "<one line>" writes it, and registering an element again with the same name and line is safe.']])
  writeFileSync(join(root, '.brgv/elements/ramp.ts'), BLOCK)
  const unknown = await brgv(['element', 'push', 'ramp'])
  assert.deepEqual([unknown.code, unknown.answer.problems], [1, ['No element in progress has the id ramp: elements_list lists them.']])
  assert.deepEqual((await brgv(['element', 'push', 'Test block'])).answer.problems, ['The argument "element" must be an element\'s id: lower case words and dashes, such as test-block.'])
})

test('a file is held before it is sent: types only as imports, a draw, and controls in shape', async () => {
  const problems = async text => {
    const made = await prepare(text, 'test-block')
    return made.ok ? [] : made.problems
  }
  assert.deepEqual(await problems(BLOCK), [])
  assert.deepEqual(await problems(starter({ id: 'test-block', name: 'Test block', says: 'A block.' })), [], 'the starter file can be sent as it is')
  assert.match((await problems(`import * as THREE from 'three'\n${BLOCK}`))[0], /^The file may import types only \(import type … from …\), since it is sent as one module: it has import … from 'three'\./)
  assert.match((await problems(`${BLOCK}\nexport const three = await import('three')`))[0], /it has import\('three'\)/)
  assert.match((await problems(`export { makeElement } from '@brgv/loom'\n${BLOCK}`))[0], /it has export … from '@brgv\/loom'/)
  assert.deepEqual(await problems('export const controls = {}'), ['The file must export draw(scene, values, colourOf): a function that builds the element and returns { object, dispose }.'])
  assert.deepEqual(await problems('export function draw() {'), ["The file is not TypeScript that can be read: '}' expected. (line 1)"])
  assert.match((await problems("throw new Error('no')\nexport function draw() {}"))[0], /^The file does not load: no$/)
  const withControls = controls => problems(`export const controls = ${JSON.stringify(controls)}\nexport function draw() {}`)
  assert.deepEqual(await withControls({ height: { title: 'Height', says: 'How high.', value: 9, min: 1, max: 5, step: 1 } }), ['The control "height" must start at a value from its least to its most.'])
  assert.match((await withControls({ Height: { title: 'Height', says: 'How high.', options: ['a', 'b'] } }))[0], /^The control "Height" /)
  assert.match((await problems(`export function draw() {}\n// ${'x'.repeat(64 * 1024)}`))[0], /an element's code is at most 65,536\.$/)
})

test('element still has the server draw what was sent, saves the picture where git ignores it, and gives the errors and warnings said while it drew', async () => {
  writeFileSync(join(root, FILE), BLOCK)
  const pushed = (await brgv(['element', 'push', 'test-block'])).answer.element
  stand.s.said = ['warning: THREE.Material: a made-up warning.']
  const { code, answer, stderr } = await brgv(['element', 'still', 'test-block'])
  assert.equal(code, 0, JSON.stringify(answer) + stderr)
  assert.deepEqual(stand.s.sent.at(-1), { name: 'elements_still', args: { element: 'test-block' } })
  const file = `.brgv/stills/element-test-block-build-${pushed.build}-${createHash('sha256').update(PNG).digest('hex').slice(0, 12)}.png`
  assert.deepEqual(answer, { ok: true, element: pushed, values: { height: 0.2, colour: 'tile-black' }, look: { family: 'storybook', values: {} }, file, numbers: { triangles: 12, buildMs: 0.4, frameMs: 0.31 }, said: ['warning: THREE.Material: a made-up warning.'] })
  assert.deepEqual(readFileSync(join(root, file)), PNG)
  assert.equal(readFileSync(join(root, '.brgv/.gitignore'), 'utf8').split('\n').includes('*'), true)

  // Values go as JSON: a control left out is at the value it starts at. The same picture keeps its one file.
  const tall = await brgv(['element', 'still', '--json', JSON.stringify({ element: 'test-block', values: { height: 2 } })])
  assert.equal(tall.code, 0, JSON.stringify(tall.answer) + tall.stderr)
  assert.deepEqual(stand.s.sent.at(-1).args, { element: 'test-block', values: { height: 2 } })
  assert.deepEqual(tall.answer.values, { height: 2, colour: 'tile-black' })
  const soft = await brgv(['element', 'still', '--json', JSON.stringify({ element: 'test-block', look: { family: 'soft' } })])
  assert.deepEqual(stand.s.sent.at(-1).args, { element: 'test-block', look: { family: 'soft' } })
  assert.deepEqual(soft.answer.look, { family: 'soft', values: {} })
  // A saved version goes by its id, by hand or as JSON.
  const wide = await brgv(['element', 'still', 'test-block', '--saved', 'wide-floor'])
  assert.equal(wide.code, 0, JSON.stringify(wide.answer) + wide.stderr)
  assert.deepEqual(stand.s.sent.at(-1).args, { element: 'test-block', saved: 'wide-floor' })
  assert.equal(wide.answer.saved, 'wide-floor')
  assert.deepEqual(readdirSync(join(root, '.brgv/stills')), [file.split('/').at(-1)])
})

test('element still answers what the server refuses: values no control takes, code that cannot be drawn, an element it does not know', async () => {
  const wrong = await brgv(['element', 'still', '--json', JSON.stringify({ element: 'test-block', values: { height: 9, width: 1 } })])
  assert.equal(wrong.code, 1)
  assert.deepEqual(wrong.answer.problems, ['The element has no control "width": its controls are height, colour.', 'The control "height" takes a number from 0.2 to 2, not 9.'])

  writeFileSync(join(root, FILE), BLOCK.replace('object.scale.z = height', 'object.scale.z = height // broken'))
  await brgv(['element', 'push', 'test-block'])
  const before = readdirSync(join(root, '.brgv/stills'))
  const failed = await brgv(['element', 'still', 'test-block'])
  assert.equal(failed.code, 1)
  assert.deepEqual(failed.answer, { ok: false, problems: ["The element's draw failed: broken is not defined"] })
  assert.deepEqual(readdirSync(join(root, '.brgv/stills')), before, 'no picture is saved')

  const unknown = await brgv(['element', 'still', 'nothing'])
  assert.deepEqual([unknown.code, unknown.answer.problems], [1, ['No element in progress has the id nothing: elements_list lists them.']])
  assert.equal(existsSync(join(root, '.brgv/elements/nothing.ts')), false)
  assert.deepEqual((await brgv(['element', 'still', 'Test block'])).answer.problems, ['The argument "element" must be an element\'s id: lower case words and dashes, such as test-block.'])
})

/** A block as an agent writes it, with three.js: the starter's own example, filled in. */
const SOLID = `import type { ColourOf, Drawn, Scene3D } from '@brgv/loom'

export const controls = {
  height: { title: 'Height', says: 'How high it is, in metres.', value: 0.6, min: 0.2, max: 2, step: 0.2 },
  colour: { title: 'Colour', says: 'Its colour.', options: ['tile-white', 'tile-black'] },
}

export function draw(scene: Scene3D, values: Record<string, number | string>, colourOf: ColourOf): Drawn {
  const THREE = scene.three
  const object = new THREE.Group()
  const height = Number(values.height)
  const geometry = new THREE.BoxGeometry(1, 1, height)
  const material = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(colourOf(String(values.colour))), roughness: 0.8 })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.z = height / 2
  object.add(mesh)
  return { object, dispose() { object.removeFromParent(); geometry.dispose(); material.dispose() } }
}
`

test('element push holds the file to TypeScript\'s check, with three.js\'s own types, and sends nothing that fails it', async () => {
  const LOOM = fileURLToPath(new URL('../../loom/src/index.ts', import.meta.url))
  const file = join(root, FILE)
  writeFileSync(file, starter({ id: 'test-block', name: 'Test block', says: 'A block.' }))
  assert.deepEqual(typeProblems(file, LOOM), [], 'the starter file passes')
  writeFileSync(file, SOLID)
  assert.deepEqual(typeProblems(file, LOOM), [], 'and so does the example it holds, filled in')
  assert.equal((await brgv(['element', 'push', 'test-block'])).code, 0)
  const build = stand.s.elements.get('test-block').build
  const sent = stand.s.sent.length

  writeFileSync(file, SOLID.replace('new THREE.BoxGeometry(', 'new THREE.BoxGeometri(').replace('roughness: 0.8 }', 'roughness: 0.8, shinyness: 3 }').replace('mesh.position.z = height / 2', 'mesh.position.z = values.height / 2'))
  const { code, answer, stderr } = await brgv(['element', 'push', 'test-block'])
  assert.equal(code, 1, stderr)
  assert.deepEqual(answer.problems, [
    "Line 12 does not pass TypeScript's check: Property 'BoxGeometri' does not exist on type 'three.js'. Did you mean 'BoxGeometry'?",
    "Line 13 does not pass TypeScript's check: Object literal may only specify known properties, and 'shinyness' does not exist in type 'MeshStandardNodeMaterialParameters'.",
    "Line 15 does not pass TypeScript's check: The left-hand side of an arithmetic operation must be of type 'any', 'number', 'bigint' or an enum type.",
    'Nothing was sent. Where TypeScript is wrong about three.js, say so on the line above with // @ts-expect-error and why.',
  ])
  assert.equal(stand.s.sent.length, sent, 'the server was not called')
  assert.equal(stand.s.elements.get('test-block').build, build)
  assert.doesNotMatch(JSON.stringify(answer), /node_modules|\/Users\//, 'no path on this Mac is said')

  // The way past a check that is wrong: said on the line, with why.
  writeFileSync(file, SOLID.replace('roughness: 0.8 }', '\n    // @ts-expect-error three.js takes it, its types do not say so yet\n    shinyness: 3,\n    roughness: 0.8 }'))
  assert.equal((await brgv(['element', 'push', 'test-block'])).code, 0)
  // Many problems are cut short.
  writeFileSync(file, SOLID.replace('  object.add(mesh)', Array.from({ length: 20 }, (_, i) => `  object.nothing${i}()`).join('\n')))
  const many = (await brgv(['element', 'push', 'test-block'])).answer.problems
  assert.equal(many.length, 14)
  assert.equal(many.at(-2), 'And 8 more.')
})


test('element show says where an element stands: in progress, made, or made with a newer build in progress', async () => {
  const page = '#/world-lab/elements/test-block'
  const latest = stand.s.elements.get('test-block')
  const progress = await brgv(['element', 'show', 'test-block'])
  assert.equal(progress.code, 0, JSON.stringify(progress.answer))
  assert.deepEqual(progress.answer, { ok: true, element: { id: 'test-block', name: 'Test block', says: 'A block to try the pipeline with.', registeredBy: 'Claude Code', registeredAt: WHEN, build: latest.build, changedAt: WHEN }, controls: Object.keys(latest.controls), made: null, state: 'in progress', page })
  assert.deepEqual(stand.s.sent.slice(-2), [{ name: 'elements_show', args: { element: 'test-block' } }, { name: 'elements_made', args: {} }])

  stand.s.made = [{ id: 'test-block', name: 'Test block', says: 'A block to try the pipeline with.', build: latest.build, approvedBy: 'Bhargav', approvedAt: WHEN }]
  const made = await brgv(['element', 'show', 'test-block'])
  assert.deepEqual([made.answer.state, made.answer.made], ['made', { build: latest.build, approvedBy: 'Bhargav', approvedAt: WHEN }])

  stand.s.made = [{ ...stand.s.made[0], build: latest.build - 1 }]
  const newer = await brgv(['element', 'show', 'test-block'])
  assert.deepEqual([newer.answer.state, newer.answer.made.build], ['made, newer build in progress', latest.build - 1])
  assert.deepEqual(textOf(newer.answer, 'element_show').split('\n').slice(2), [
    `  Made: build ${latest.build - 1}, approved by Bhargav at ${WHEN}. Build ${latest.build} is newer, and in progress until he approves it.`,
    `Its page in the control center: ${page}.`,
  ])
  stand.s.made = []
  const unknown = await brgv(['element', 'show', 'nothing'])
  assert.deepEqual([unknown.code, unknown.answer.problems], [1, ['No element in progress has the id nothing: elements_list lists them.']])
})
