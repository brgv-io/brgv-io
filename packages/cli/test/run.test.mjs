import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse, run } from '../src/run.ts'

const none = { stdin: async () => undefined }

test('a person gives arguments as words; the gate gives one JSON object; both answer in JSON with --json', () => {
  const words = parse(['item', 'show', 'thread', 'component/toggle', '--json'])
  assert.equal(words.kind, 'call')
  assert.deepEqual([words.fn.name, words.words, words.object, words.json], ['item_show', ['thread', 'component/toggle'], undefined, true])
  const gate = parse(['item', 'show', '--json', '{"package":"thread","id":"component/toggle"}'])
  assert.deepEqual([gate.fn.name, gate.words, gate.object, gate.json], ['item_show', [], { package: 'thread', id: 'component/toggle' }, true])
  assert.equal(parse(['item', 'list', 'thread']).json, false)
})

test('a flag sets one argument: check thread --all-lines is lines all, as the gate gives it', () => {
  const words = parse(['check', 'web', '--all-lines'])
  assert.deepEqual([words.fn.name, words.words, words.flags], ['check', ['web'], { lines: 'all' }])
  const gate = parse(['check', '--json', '{"package":"web","lines":"all"}'])
  assert.deepEqual(gate.object, { package: 'web', lines: 'all' })
  assert.deepEqual(parse(['check', 'web']).flags, {})
})

test('what the command cannot take, it says in a sentence, with exit code 2', async () => {
  const wrong = async argv => {
    const outcome = await run(argv, none)
    assert.equal(outcome.code, 2, argv.join(' '))
    return outcome.answer.problems
  }
  assert.deepEqual(await wrong(['item', 'show', 'thread', 'component/toggle', '--json', '{"id":"x"}']), ['Give the arguments as words and flags or as one JSON object after --json, not both.'])
  assert.deepEqual(await wrong(['item', 'list', 'thread', 'extra']), ['brgv item list takes one word (package), not 2.'])
  assert.match((await wrong(['paint', 'thread']))[0], /^brgv has no command "paint thread"\. Its commands: capabilities, item list, item show, item choices, demo write, check\.$/)
  assert.deepEqual(await wrong(['check', 'thread', '--fast']), ['brgv check has no flag --fast: it takes --all-lines, --json and --help.'])
  assert.deepEqual(await wrong(['item', 'list', 'thread', '--all-lines']), ['brgv item list has no flag --all-lines: it takes --json and --help.'])
  assert.deepEqual(await wrong(['check', 'logo']), ['The argument "package" must be one of: thread, web, me, lab, control-center, server.'])
  assert.deepEqual(await wrong(['item', 'list', 'logo']), ['The argument "package" must be one of: thread.'])
  assert.deepEqual(await wrong(['item', 'show', 'thread']), ['brgv item show needs "id".'])
  assert.deepEqual(await wrong(['item', 'choices', 'thread', 'toggle']), ['brgv item choices needs "choices". Give the choices on stdin, or every argument as JSON after --json.'])
  assert.deepEqual(await wrong(['item', 'choices', '--json', '{"package":"thread","component":"toggle","choices":{},"extra":1}']), ['brgv item choices takes no argument "extra".'])
  assert.deepEqual(await wrong(['item', 'choices', '--json', '{"package":"thread","component":"Toggle","choices":{"size":{"title":"Size","says":"How big.","options":["sm"]}}}']), [
    'The argument "component" must be lower case words and dashes, such as toggle or button-group.',
    'The argument "choices.size.options" must offer at least two values.',
  ])
  assert.deepEqual(await wrong(['item', 'show', '--json', '{nope']), [`The arguments after --json are not JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2).`])
})

test('the choices and the demo may come on stdin', async () => {
  const outcome = await run(['item', 'choices', 'thread', 'toggle', '--json'], { stdin: async () => '{ "size": 3 }' })
  assert.equal(outcome.code, 2)
  assert.deepEqual(outcome.answer.problems, ['The argument "choices.size" must be a pick ({ title, says, options }) or a range ({ title, says, value, min, max, step }).'])
})

test('capabilities answers the declaration, and help lists every command', async () => {
  const capabilities = await run(['capabilities', '--json'], none)
  assert.equal(capabilities.code, 0)
  assert.equal(JSON.parse(capabilities.out).functions.length, 5)
  const help = await run([], none)
  for (const line of ['brgv capabilities', 'brgv item list <package>', 'brgv item show <package> <id>', 'brgv item choices <package> <component> < choices.json', 'brgv demo write <package> <component> < content.tsx', 'brgv check <package>']) {
    assert.ok(help.out.includes(line), line)
  }
})
