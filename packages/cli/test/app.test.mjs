import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as thread from '../../thread/src/index.ts'
import { FUNCTIONS } from '../src/declaration.ts'
import { Wheel, IDLE, SETTLE, NOTCH } from '../src/app/wheel.ts'
import { diff, changes } from '../src/app/diff.ts'
import { HOME, RUN, treeOf, idOfComponent } from '../src/app/tree.ts'
import { givenFor, missing, pick, start, runOf } from '../src/app/runs.ts'
import { logo, sizeAt } from '../src/app/logo.ts'
import { Screen } from '../src/app/screen.ts'
import { command } from '../src/app/command.ts'

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url))

/** Moves a wheel on from `from` to `to` ms in 16 ms frames; gives every entry it came to rest on. */
function play(wheel, from, to) {
  const told = []
  for (let t = from; t <= to; t += 16) {
    const rest = wheel.tick(t, 16)
    if (rest !== undefined) told.push(rest)
  }
  return told
}

test('brgv alone, when not typed in a terminal, still answers with what it can do: pipes and the gate never get the app', () => {
  const run = spawnSync(process.execPath, [MAIN], { encoding: 'utf8', input: '' })
  assert.equal(run.status, 0)
  assert.match(run.stdout, /^brgv: the garden's door/)
})

test('a key turns the wheel one entry, at the ends no further, and its owner knows at once', () => {
  const wheel = new Wheel(3, 0, 0)
  assert.equal(wheel.step(-1), undefined)
  assert.equal(wheel.step(1), 1)
  assert.equal(wheel.told, 1)
  assert.deepEqual(play(wheel, 0, 1000), [], 'a key is a choice already told: gliding there tells nothing more')
  assert.equal(wheel.at, 1)
  wheel.go(2)
  assert.equal(wheel.step(1), undefined)
})

test('a mouse wheel glides, comes to rest on the nearest entry once it stops, and says where it rests', () => {
  const wheel = new Wheel(10, 0, 0)
  for (let i = 0; i < 9; i++) wheel.scroll(NOTCH, i * 10)
  const told = play(wheel, 0, 1500)
  assert.equal(wheel.at, Math.round(9 * NOTCH))
  assert.equal(told.at(-1), 3, 'the last entry it tells is where it came to rest')
  assert.deepEqual(told, [...told].sort((x, y) => x - y), 'on the way, it tells only the entries it lingered on, in the order it passed them')
  assert.ok(IDLE > 0 && SETTLE > 0)
  assert.equal(wheel.moving, false)
})

test('one notch of a mouse wheel, less than an entry, still turns the wheel one entry, never back where it was', () => {
  const down = new Wheel(5, 2, 0)
  down.scroll(NOTCH, 0)
  play(down, 0, 1000)
  assert.equal(down.at, 3)
  const up = new Wheel(5, 2, 0)
  up.scroll(-NOTCH, 0)
  play(up, 0, 1000)
  assert.equal(up.at, 1)
})

test('the change a write will make: what goes before what comes, a little around it, the rest folded', () => {
  const before = 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj\n'
  const lines = diff(before, before.replace('d', 'D'))
  assert.deepEqual(lines.map(l => `${l.kind} ${l.text}`), ['same a', 'same b', 'same c', 'gone d', 'new D', 'same e', 'same f', 'skip 4 lines the same'])
  assert.equal(changes(lines), true)
  assert.equal(changes(diff(before, before)), false)
  assert.deepEqual(diff('x\n', '{}\n').map(l => l.kind), ['gone', 'new'])
})

test("the wheel holds home and every command of the declaration, in its order, each ending with the way to run it", () => {
  const bar = treeOf()
  assert.equal(bar[0].id, HOME)
  assert.deepEqual(bar.slice(1).map(n => n.fn.name), FUNCTIONS.map(f => f.name))
  for (const node of bar.slice(1)) {
    assert.equal(node.children.at(-1).id, RUN)
    assert.deepEqual(node.children.slice(0, -1).map(n => n.arg), Object.keys(node.fn.args.shape), `${node.name}: an entry per argument, in order`)
  }
})

test("every argument offers its values: a declared list, thread's components by file name, every item by id; text on stdin is edited", () => {
  const byName = Object.fromEntries(treeOf().slice(1).map(n => [n.fn.name, Object.fromEntries(n.children.map(c => [c.id, c]))]))
  const leaves = node => (node.children.length ? node.children.flatMap(leaves) : [node])
  assert.deepEqual(byName.check.package.children.map(v => v.value), ['thread', 'world', 'web', 'me', 'lab', 'control-center', 'server'])
  assert.deepEqual(byName.check.lines.children.map(v => v.value), ['changed', 'all'])
  const components = leaves(byName.item_choices.component).map(v => v.value)
  assert.deepEqual(components.sort(), thread.items.filter(i => i.kind === 'component').map(i => i.data.component).sort())
  assert.deepEqual(byName.item_choices.component.children.map(g => g.name), [...new Set(thread.items.filter(i => i.kind === 'component').map(i => i.group))])
  const ids = leaves(byName.item_show.id).map(v => v.value)
  assert.deepEqual(ids.sort(), thread.items.map(i => i.id).sort(), 'every item once')
  assert.equal(byName.item_choices.choices.edit, 'json')
  assert.equal(byName.demo_write.content.edit, 'text')
  const garden = Object.entries(byName).filter(([name]) => !name.startsWith('world_') && !name.startsWith('element_'))
  assert.ok(garden.flatMap(([, args]) => Object.values(args)).every(n => !n.later), "the app can fill every argument of the garden's commands")
  assert.deepEqual(byName.world_still.view.children.map(v => v.value), ['top', 'element'])
  assert.deepEqual(Object.values(byName.world_set).filter(n => n.later).map(n => n.arg), ['world', 'path', 'value'], "a world's words are typed, not picked: the app shows them as to come")
  assert.equal(idOfComponent('button-group'), 'component/button-group')
  assert.equal(idOfComponent('nope'), undefined)
})

test('an argument with one value has it from the start; a command runs only once every argument it needs is given', () => {
  const [list, show] = FUNCTIONS
  assert.equal(givenFor(list).package, 'thread')
  assert.deepEqual(missing(list), [])
  assert.deepEqual(missing(show), ['id'])
  pick(show, 'id', 'component/toggle')
  assert.deepEqual(missing(show), [])
})

test('a run is the command as a person runs it, in its own process, with its answer and how it went', async () => {
  const [list] = FUNCTIONS
  await new Promise(done => start(list, () => runOf(list).code !== undefined && done()))
  const run = runOf(list)
  assert.equal(run.code, 0)
  assert.match(run.lines[0], /^@brgv\/thread: /)
  assert.ok(run.ended > run.started)
})

test('the logo is braille cells, its front white and its echoes in the look’s colours, and fits the size it is asked for', () => {
  for (const rows of [6, 11]) {
    const drawn = logo(rows)
    assert.equal(drawn.length, rows)
    assert.ok(drawn.every(row => row.length === sizeAt(rows).cols))
    const cells = drawn.flat().filter(Boolean)
    assert.ok(cells.every(c => c.ch >= '⠁' && c.ch <= '⣿'))
    assert.ok(cells.some(c => c.fg.join() === '255,255,255'), 'the front is white')
    assert.ok(cells.some(c => c.fg.join() !== '255,255,255'), 'the echoes are in colour')
  }
  const out = logo(11, [0, 0, 0, 0]).flat().filter(Boolean)
  assert.ok(out.every(c => c.fg.join() === '255,255,255'), 'with its echoes in, only the front shows')
  assert.ok(logo(11, undefined, 'main').flat().filter(Boolean).every(c => c.fg.join() !== '255,255,255'), 'the main look has no white front')
})

test("a command's page shows the line a person types, filled in with what is picked, and the gate's line", () => {
  const screen = new Screen(80, 40)
  const show = FUNCTIONS[1]
  command(screen, show, 0, 0, 80, 39, { package: 'thread', id: 'component/toggle' }, 'id')
  const text = screen.toString().replace(/\x1b\[[\d;?]*[A-Za-z]/g, '')
  assert.match(text, /pnpm brgv item show thread component\/toggle/)
  assert.match(text, /pnpm exec brgv item show --json '\{"package":"thread","id":"component\/toggle"\}'/)
})
