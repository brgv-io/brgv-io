import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, problems } from '@brgv/item'
import { FUNCTIONS, argumentsOf, byGate, byHand } from '../src/declaration.ts'
import * as cli from '../src/package.ts'
import { parse } from '../src/run.ts'

test('the command as swatch shows it keeps the item contract: the declaration and one item per command', () => {
  assert.deepEqual(problems(cli), [])
  assert.deepEqual(cli.items.map(i => i.id), ['declaration', 'command/item-list', 'command/item-show', 'command/item-choices', 'command/demo-write', 'command/check', 'command/world-create', 'command/world-open', 'command/world-set', 'command/world-still', 'command/world-round-save', 'command/world-ship', 'command/element-register', 'command/element-push', 'command/element-still', 'command/element-show', 'command/world-plan-register', 'command/world-plan-show'])
  assert.deepEqual(cli.items.map(i => i.group ?? ''), ['', 'Read', 'Read', 'Write', 'Write', 'Check', 'World', 'World', 'World', 'World', 'World', 'World', 'World', 'World', 'World', 'World', 'World', 'World'])
})

test("a command's controls are only its arguments that have a list of values", () => {
  const paths = Object.fromEntries(cli.items.map(i => [i.id, fieldsOf(i.controls).map(f => f.path)]))
  assert.deepEqual(paths, {
    declaration: [],
    'command/item-list': ['args.package'],
    'command/item-show': ['args.package', 'args.id'],
    'command/item-choices': ['args.package', 'args.component'],
    'command/demo-write': ['args.package', 'args.component'],
    'command/check': ['args.package'],
    'command/world-create': [],
    'command/world-open': [],
    'command/world-set': [],
    'command/world-still': [],
    'command/world-round-save': [],
    'command/world-ship': [],
    'command/element-register': [],
    'command/element-push': [],
    'command/element-still': [],
    'command/element-show': [],
    'command/world-plan-register': [],
    'command/world-plan-show': [],
  })
  const check = fieldsOf(cli.items.find(i => i.id === 'command/check').controls).find(f => f.path === 'args.package')
  assert.deepEqual(check.options, ['thread', 'world', 'web', 'me', 'lab', 'control-center', 'server'], 'check takes the shipped worlds and the apps as well as thread')
  assert.deepEqual(fieldsOf(cli.items[1].controls)[0].options, ['thread'])
  const show = fieldsOf(cli.items[2].controls).find(f => f.path === 'args.id')
  assert.equal(show.default, 'component/toggle')
  assert.ok(show.options.includes('colour/blue'), "every item of thread's, not only its components")
  const component = fieldsOf(cli.items[3].controls).find(f => f.path === 'args.component')
  assert.equal(component.options.length, 71)
})

test("each command's docs give its arguments as props, from the same schema the command checks them by", async () => {
  const docs = await cli.docs()
  assert.deepEqual(Object.keys(docs), cli.items.map(i => i.id))
  for (const f of FUNCTIONS) {
    const [part] = docs[cli.idOf(f)].parts
    assert.deepEqual(part.props.map(p => p.name), Object.keys(argumentsOf(f).properties), f.name)
    for (const prop of part.props) assert.ok(prop.says && prop.required === (argumentsOf(f).required ?? []).includes(prop.name), `${f.name} ${prop.name}`)
  }
  assert.deepEqual(docs['command/item-choices'].examples.map(e => e.code), [
    'pnpm brgv item choices thread toggle < choices.json',
    `pnpm exec brgv item choices --json '{"package":"thread","component":"toggle","choices":<choices>}'`,
  ])
  assert.deepEqual(docs['command/check'].examples.map(e => e.code), ['pnpm brgv check thread', `pnpm exec brgv check --json '{"package":"thread"}'`])
  const check = FUNCTIONS.find(f => f.name === 'check')
  assert.equal(byHand(check, { package: 'me', lines: 'all' }), 'pnpm brgv check me --all-lines')
  assert.equal(byGate(check, { package: 'me', lines: 'all' }), `pnpm exec brgv check --json '{"package":"me","lines":"all"}'`)
  const still = FUNCTIONS.find(f => f.name === 'world_still')
  assert.equal(byHand(still, {}), 'pnpm brgv world still <world>')
  assert.equal(byHand(still, { world: 'dunes', view: 'element', element: 'dunes', stage: 'crests' }), 'pnpm brgv world still dunes --view element dunes --stage crests')
  assert.deepEqual(parse(byHand(still, { world: 'dunes', view: 'element', element: 'dunes', stage: 'crests' }).split(' ').slice(2)).flags, { view: 'element', stage: 'crests' })
  assert.equal(docs['command/world-set'].parts[0].props.find(p => p.name === 'value').type, 'JSON')
})

test("the gate's line, with every argument given, is one the command reads as the same arguments", () => {
  const f = FUNCTIONS.find(each => each.name === 'item_show')
  const args = { package: 'thread', id: 'colour/blue' }
  assert.equal(byHand(f, args), 'pnpm brgv item show thread colour/blue')
  const line = byGate(f, args)
  const json = line.match(/--json '(.*)'$/)[1]
  const parsed = parse(['item', 'show', '--json', json])
  assert.deepEqual(parsed.object, args)
  assert.equal(parsed.fn.name, 'item_show')
})
