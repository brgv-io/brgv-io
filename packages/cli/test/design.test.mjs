// D-056's design rules: each rule refuses what it should with a sentence that says what to use instead, passes what
// it should, holds a branch only to the lines it changes, and lets a brgv-allow mark with a reason pass a line.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { addedLines } from '../src/changed.ts'
import { findingsIn, judge, marksIn, systemOf } from '../src/design.ts'
import { ROOT, brgv, copyOfThread, git } from './copy.mjs'

const system = await systemOf(join(ROOT, 'packages', 'thread', 'src'), file => import(pathToFileURL(file).href))

/** The sentences the rules give for a file, as `rule: sentence`. */
const said = (code, file = 'a.tsx') => findingsIn(file, code, system).map(f => `${f.rule}: ${f.sentence}`)
const jsx = body => `export const A = () => ${body}`

test("the elements thread has components for are read from its COMPONENTS and docs, not kept by hand", () => {
  const stands = Object.fromEntries([...system.elements].map(([element, stands]) => [element, stands.map(s => s.name)]))
  assert.deepEqual(Object.keys(stands).sort(), ['button', 'caption', 'dialog', 'input', 'kbd', 'label', 'optgroup', 'option', 'progress', 'select', 'table', 'tbody', 'td', 'textarea', 'tfoot', 'th', 'thead', 'tr'])
  assert.deepEqual(stands.select, ['Select', 'NativeSelect'])
  assert.deepEqual(stands.tr, ['TableRow'])
  assert.deepEqual(Object.fromEntries([...system.inputs].map(([type, stand]) => [type, stand.name])), { checkbox: 'Checkbox', radio: 'RadioGroup' })
  assert.deepEqual(system.builtOn.get('radix-ui').get('Dialog').map(s => s.name), ['Dialog', 'Sheet'])
})

test('components: a plain element thread has a component for fails, pointing to the component', () => {
  assert.deepEqual(said(jsx('<button onClick={() => 1}>Go</button>')), ['components: Use `<Button>` from `@brgv/thread/ui/button`, not `<button>`'])
  assert.deepEqual(said(jsx('<input />')), ['components: Use `<Input>` from `@brgv/thread/ui/input`, not `<input>`'])
  assert.deepEqual(said(jsx('<input type="checkbox" />')), ['components: Use `<Checkbox>` from `@brgv/thread/ui/checkbox`, not `<input type="checkbox">`'])
  assert.deepEqual(said(jsx('<select>\n<option>One</option>\n</select>')), ['components: Use `<Select>` from `@brgv/thread/ui/select` or `<NativeSelect>` from `@brgv/thread/ui/native-select`, not `<select>`'], 'the option inside is part of the same fix')
  assert.deepEqual(said(`import { DialogTrigger } from '@brgv/thread/ui/dialog'\n${jsx('<DialogTrigger><button>Open</button></DialogTrigger>')}`), ['components: Use `<Button>` from `@brgv/thread/ui/button`, not `<button>`'])
})

test('components: thread components, elements thread has none for, and an element directly inside a part with asChild pass', () => {
  assert.deepEqual(said(`import { Button } from '@brgv/thread/ui/button'\n${jsx('<Button>Go</Button>')}`), [])
  assert.deepEqual(said(jsx('<div><span>Fine</span><a href="#add">Add</a></div>')), [])
  assert.deepEqual(said(`import { DialogTrigger } from '@brgv/thread/ui/dialog'\n${jsx('<DialogTrigger asChild><button>Open</button></DialogTrigger>')}`), [])
})

test('imports: the primitives thread is built on, other UI kits and other icon sets fail; lucide-react passes', () => {
  assert.deepEqual(said("import { Dialog } from 'radix-ui'"), ["imports: Use `<Dialog>` from `@brgv/thread/ui/dialog` or `<Sheet>` from `@brgv/thread/ui/sheet`, not `Dialog` from `radix-ui`: thread's is built on it, with brgv's look"])
  assert.deepEqual(said("import { Button } from '@mui/material'"), ["imports: Use thread's components (`@brgv/thread/ui/…`), not `@mui/material`: brgv's interface comes from thread"])
  assert.deepEqual(said("import { FaBeer } from 'react-icons/fa'"), ['imports: Use icons from `lucide-react`, the one icon set brgv uses, not `react-icons/fa`'])
  assert.match(said("import * as Radix from 'radix-ui'")[0], /^imports: Use thread's components .*not all of `radix-ui`/)
  for (const passes of ["import { PlusIcon } from 'lucide-react'", "import { toast } from 'sonner'", "import type { DialogProps } from 'radix-ui'", "import { Button } from '@brgv/thread/ui/button'"]) assert.deepEqual(said(passes), [], passes)
})

test('colour: hex, colour functions, named colours and palette classes fail, naming the token or the nearest', () => {
  assert.deepEqual(said('.a {\n  color: #3d70ff;\n  background: #0a0a0a;\n  fill: blue;\n}', 'a.css'), [
    "colour: `#3d70ff` is thread's `blue`: use `var(--blue)`, not the value",
    'colour: thread has no colour `#0a0a0a`: use the nearest, `var(--background)` (#000000), or ask Bhargav for a new one',
    "colour: `blue` is the browser's blue, not brgv's: use `var(--blue)`",
  ])
  assert.deepEqual(said("const c = 'rgb(255, 0, 0)'"), ["colour: thread has no colour `rgb(255, 0, 0)`: use the nearest, `colourOf('destructive')` from `@brgv/thread` (#ff3b1f), or ask Bhargav for a new one"])
  assert.deepEqual(said(jsx('<p className="text-white bg-red-500">x</p>')), [
    "colour: `text-white` is Tailwind's white: use thread's `text-foreground` or `text-overlap`",
    "colour: Use a class of one of thread's colours, such as `bg-red`, not Tailwind's `bg-red-500`",
  ])
})

test("colour: thread's tokens, as variables and classes, and a # that is no colour pass", () => {
  assert.deepEqual(said('.a {\n  border-color: var(--blue);\n  color: currentColor;\n}', 'a.css'), [])
  assert.deepEqual(said(jsx('<a href="#add" className="text-foreground bg-blue">x</a>')), [])
})

test('arbitrary: a […] value where a scale exists fails, with the nearest step; one that only reads a variable passes', () => {
  assert.deepEqual(said(jsx('<p className="p-[13px] text-[15px] rounded-[6px] h-[34rem]">x</p>')), [
    "arbitrary: Use the spacing scale, Tailwind's 4px steps, not `p-[13px]`: the nearest step is `p-3.5` (14px)",
    "arbitrary: Use one of thread's type styles, not `text-[15px]`: the nearest is `--type-body` (16px/24px), set with `font: var(--type-body)`",
    'arbitrary: Use the radius scale, not `rounded-[6px]`: the nearest is `rounded-sm` (12px)',
    "arbitrary: Use the spacing scale, Tailwind's 4px steps, not `h-[34rem]`: the nearest step is `h-136` (544px)",
  ])
  assert.deepEqual(said(jsx('<p className="bg-[#fff]">x</p>')), ["colour: `#fff` is thread's `foreground` and `overlap`: use `bg-foreground` or `bg-overlap`, not the value"])
  assert.deepEqual(said(jsx('<p className="rounded-(--control-radius) w-[var(--at)] grid-cols-[auto_1fr] p-4">x</p>')), [])
})

test('style: colour, spacing, type and radius in inline style fail; custom properties pass', () => {
  assert.deepEqual(said(jsx("<p style={{ background: '#000', padding: 12 }}>x</p>")), [
    "style: Move `background` out of `style` into a class that reads a colour token, such as `bg-background`, or `var(--background)` in the app's CSS",
    "style: Move `padding` out of `style` into a class on the spacing scale, such as `p-4` (Tailwind's 4px steps); a value worked out at run time reaches the class as a custom property, `style={{ '--pad': … }}`",
  ])
  assert.deepEqual(said(jsx("<p style={{ '--dot': '4px', opacity: 0.5 }}>x</p>")), [])
})

test('motion: written-out durations and easings fail, naming the nearest token; the tokens and prose pass', () => {
  assert.deepEqual(said('.a {\n  transition: opacity 320ms ease-out;\n}', 'a.css'), [
    'motion: `320ms` is not a motion token: use the nearest, `var(--time-arrive)` (420ms), or ask Bhargav for a new one',
    "motion: `ease-out` is the browser's easing, not brgv's: use `var(--ease-out)`",
  ])
  assert.deepEqual(said(jsx('<p className="duration-300">x</p>')), ['motion: `duration-300` is not a motion token: use the nearest, `duration-(--time-arrive)` (420ms), or ask Bhargav for a new one'])
  assert.deepEqual(said('const spring = { duration: 300 }'), ['motion: `300` (ms) is not a motion token: use the nearest, `motion.time.arrive` from `@brgv/thread` (420ms), or ask Bhargav for a new one'])
  assert.deepEqual(said('.a {\n  transition: opacity var(--time-quick) var(--ease-out);\n}', 'a.css'), [])
  assert.deepEqual(said(jsx('<p className="duration-(--time-quick)">x</p>')), [])
  assert.deepEqual(said("const words = 'Release changes with ease, in 3 steps'"), [])
})

const MARKED = [
  'export const A = () => (', //                                    1
  '  <div>', //                                                     2
  '    <button>Go</button> {/* brgv-allow: the native picker */}', // 3: passes its own line
  '    {/* brgv-allow: the native picker, again */}', //            4: alone on its line, passes the next
  '    <button>Go</button>', //                                     5
  '    <button>Go</button> {/* brgv-allow */}', //                  6: no reason
  '    <p>Fine</p> {/* brgv-allow: nothing to pass */}', //         7: passes nothing
  '  </div>', //                                                    8
  ')',
].join('\n')

test('brgv-allow: a mark passes its line, or the next when alone on its line; one with no reason, or that passes nothing, fails', () => {
  assert.deepEqual(marksIn(MARKED).map(m => [m.line, m.covers, m.reason]), [[3, [3], 'the native picker'], [4, [4, 5], 'the native picker, again'], [6, [6], ''], [7, [7], 'nothing to pass']])
  const { problems, allowed } = judge([{ file: 'a.tsx', code: MARKED, lines: 'all', changed: new Set([3, 4, 5, 6, 7]) }], system)
  assert.deepEqual(problems, [
    'Use `<Button>` from `@brgv/thread/ui/button`, not `<button>` (a.tsx:6).',
    'A brgv-allow mark needs its reason after a colon, `// brgv-allow: <why this line cannot use the design system>` (a.tsx:6).',
    'This brgv-allow mark passes nothing, because no rule refuses the line it covers: take it out (a.tsx:7).',
  ])
  assert.deepEqual(allowed, [
    { file: 'a.tsx', line: 3, reason: 'the native picker', passes: ['components'], new: true },
    { file: 'a.tsx', line: 4, reason: 'the native picker, again', passes: ['components'], new: true },
    { file: 'a.tsx', line: 6, reason: '', passes: [], new: true },
    { file: 'a.tsx', line: 7, reason: 'nothing to pass', passes: [], new: true },
  ], 'every mark is listed, whether it passes or fails')
})

test('changed lines: only the lines given are held to the rules, marks too; every mark is still listed', () => {
  const { problems, allowed } = judge([{ file: 'a.tsx', code: MARKED, lines: new Set([1, 2, 8]), changed: new Set([1, 2, 8]) }], system)
  assert.deepEqual(problems, [])
  assert.deepEqual(allowed.map(m => [m.line, m.new]), [[3, false], [4, false], [6, false], [7, false]])
})

test('the lines a diff adds are read from its hunks, by the new path; deleted lines add none', () => {
  const diff = [
    'diff --git a/apps/me/app/a.tsx b/apps/me/app/a.tsx',
    '--- a/apps/me/app/a.tsx',
    '+++ b/apps/me/app/a.tsx',
    '@@ -3,0 +4,2 @@ export',
    '+one',
    '+two',
    '@@ -9 +11 @@ export',
    '-old',
    '+new',
    '@@ -20,3 +22,0 @@',
    '-gone',
    'diff --git a/apps/me/app/old.css b/apps/me/app/new.css',
    '--- a/apps/me/app/old.css',
    '+++ b/apps/me/app/new.css',
    '@@ -1 +1 @@',
    '-a',
    '+b',
    'diff --git a/apps/me/app/b.tsx b/apps/me/app/b.tsx',
    '--- a/apps/me/app/b.tsx',
    '+++ /dev/null',
    '@@ -1,2 +0,0 @@',
  ].join('\n')
  assert.deepEqual(Object.fromEntries([...addedLines(diff)].map(([file, lines]) => [file, [...lines]])), { 'apps/me/app/a.tsx': [4, 5, 11], 'apps/me/app/new.css': [1] })
})

test('check holds an app to the lines its branch changes since main; --all-lines holds every line; marks are listed and counted', () => {
  const copy = copyOfThread()
  try {
    const me = join(copy.root, 'apps', 'me')
    const old = jsx('(\n  <button>Old</button>\n)\n')
    mkdirSync(join(me, 'app'), { recursive: true })
    writeFileSync(join(me, 'package.json'), JSON.stringify({ name: '@brgv/me', private: true, brgv: { role: 'app' } }, null, 2))
    writeFileSync(join(me, 'app', 'page.tsx'), old)
    git(copy.root, 'add', '-A')
    git(copy.root, 'commit', '-q', '-m', 'me, before the rules')
    git(copy.root, 'checkout', '-q', '-b', 'work')
    writeFileSync(join(me, 'app', 'page.tsx'), `${old}export const B = () => <input type="checkbox" />\n`)
    writeFileSync(join(me, 'app', 'page.css'), '.a {\n  /* brgv-allow: the print colour, which thread has no token for */\n  color: #123456;\n  background: #3d70ff;\n}\n')

    const changed = brgv(copy.root, ['check', 'me', '--json'])
    assert.equal(changed.code, 1, JSON.stringify(changed.answer, null, 2))
    assert.deepEqual(changed.answer.checks.map(c => [c.name, c.ok]), [['roles', true], ['design', false]], 'an app gets the roles and design checks only')
    const design = changed.answer.checks.find(c => c.name === 'design')
    assert.deepEqual(design.problems, [
      "`#3d70ff` is thread's `blue`: use `var(--blue)`, not the value (apps/me/app/page.css:4).",
      'Use `<Checkbox>` from `@brgv/thread/ui/checkbox`, not `<input type="checkbox">` (apps/me/app/page.tsx:4).',
    ], "the old <button> on main's line is not held to the rules")
    assert.equal(design.lines, 'changed')
    assert.equal(design.compared.main, 'main')
    assert.equal(design.files, 2, "its page and stylesheet; its package.json is not code")
    assert.deepEqual(design.allowed, { count: 1, marks: [{ file: 'apps/me/app/page.css', line: 2, reason: 'the print colour, which thread has no token for', passes: ['colour'], new: true }] })

    const all = brgv(copy.root, ['check', 'me', '--all-lines', '--json'])
    const audit = all.answer.checks.find(c => c.name === 'design')
    assert.equal(audit.lines, 'all')
    assert.deepEqual(audit.problems.map(p => p.match(/\(([^()]*)\)\.$/)[1]), ['apps/me/app/page.css:4', 'apps/me/app/page.tsx:2', 'apps/me/app/page.tsx:4'])
    assert.equal(all.answer.lines, 'all')

    const text = brgv(copy.root, ['check', 'me'])
    assert.match(text.answer, /^ {4}Read the lines changed since main \([0-9a-f]{7}\) of 2 files\.$/m)
    assert.match(text.answer, /^ {4}brgv-allow: 1 mark:\n {6}apps\/me\/app\/page\.css:2 passes colour, new: the print colour, which thread has no token for$/m)
    assert.match(text.answer, /^me fails 1 of 2 checks\.$/m)

    git(copy.root, 'branch', '-m', 'main', 'trunk')
    const lost = brgv(copy.root, ['check', 'me', '--json'])
    assert.deepEqual(lost.answer.checks.find(c => c.name === 'design').problems, ['There is no main or origin/main to compare this branch with, so the lines it changes cannot be found: fetch main, or check every line with --all-lines.'])
    assert.equal(brgv(copy.root, ['check', 'me', '--all-lines', '--json']).answer.checks.find(c => c.name === 'design').problems.length, 3)
  } finally {
    copy.remove()
  }
})
