import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ECHO, MOVED, SLACK, dragged, landsOn, settle, shows, was } from '../src/lib/switch.ts'

// The switch (`src/ui/switch.tsx`, `src/switch.css`): a blue pill whose white thumb is tapped or dragged across.
const land = (from, goal) => {
  let at = from
  let speed = 0
  let furthest = from
  let frames = 0
  while (frames < 600) {
    ;[at, speed] = settle(at, speed, goal, 1 / 60)
    furthest = goal > from ? Math.max(furthest, at) : Math.min(furthest, at)
    frames++
    if (at === goal && speed === 0) break
  }
  return { furthest, ms: (frames * 1000) / 60, at }
}

test('it lands with a bump that passes the end a little, and settles in under a second', () => {
  const on = land(0, 1)
  assert.equal(on.at, 1)
  assert.ok(on.furthest > 1.1 && on.furthest < 1.4, `passes on by ${on.furthest - 1}`)
  assert.ok(on.ms < 1000, `settles in ${on.ms} ms`)
  const off = land(1, 0)
  assert.equal(off.at, 0)
  assert.ok(off.furthest < -0.1)
})

test('a press that moves a few px is still a tap; a drag follows the finger, a little past either end', () => {
  assert.equal(MOVED, 4)
  assert.equal(dragged(0, 16, 32), 0.5)
  assert.equal(dragged(1, -8, 32), 0.75)
  assert.equal(dragged(0, 100, 32), 1 + SLACK)
  assert.equal(dragged(1, -100, 32), -SLACK)
  assert.equal(dragged(0.3, 10, 0), 0.3)
})

test('it lands on only past halfway, however fast it was flicked', () => {
  assert.equal(landsOn(0.51), true)
  assert.equal(landsOn(0.5), false)
  assert.equal(landsOn(1.05), true)
  assert.equal(landsOn(-0.05), false)
})

test('three echoes, close together, fade into the thumb as it stops, the nearest the strongest', () => {
  assert.deepEqual(ECHO, { count: 3, apart: 32 })
  assert.equal(shows(0, 0, 3), 0)
  assert.equal(shows(-20, 0, 3), 1)
  assert.equal(shows(4, 0, 3), 0.5)
  assert.ok(shows(20, 0, 3) > shows(20, 1, 3) && shows(20, 1, 3) > shows(20, 2, 3) && shows(20, 2, 3) > 0)
})

test('an echo stands where the thumb was, or where it was first seen', () => {
  const seen = [[0, 0], [16, 0.1], [32, 0.4], [48, 0.8]]
  assert.equal(was(seen, 40), 0.4)
  assert.equal(was(seen, 48), 0.8)
  assert.equal(was(seen, -10), 0)
  assert.equal(was([], 10), undefined)
})

test('the pill reads its size and colours from tokens, and is calm under reduced motion', () => {
  const css = readFileSync(new URL('../src/switch.css', import.meta.url), 'utf8')
  const ui = readFileSync(new URL('../src/ui/switch.tsx', import.meta.url), 'utf8')
  assert.match(css, /--switch-height: var\(--control-height\)/)
  assert.match(css, /--switch-width: calc\(var\(--switch-height\) \* 1\.8\)/)
  assert.match(css, /--switch-gap: 4px/)
  assert.match(css, /--switch-off: var\(--card\)/)
  assert.match(css, /--switch-on: var\(--selected\)/)
  assert.match(css, /\[data-slot="switch-thumb"\] \{\s*background: var\(--foreground\)/)
  assert.doesNotMatch(css + ui, /#[0-9a-f]{3,6}\b/i)
  assert.match(ui, /calm\(\)/)
  assert.match(ui, /focus-visible:outline-selected/)
  assert.match(readFileSync(new URL('../src/ui.css', import.meta.url), 'utf8'), /@import "\.\/switch\.css"/)
  assert.equal(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).exports['./switch.css'], './src/switch.css')
})
