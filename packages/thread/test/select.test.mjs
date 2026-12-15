import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { easing } from '../src/lib/echo.ts'
import { RING_ROOM, SMEAR_BOX, smear, smearFrames } from '../src/lib/select.ts'

// The select (`src/ui/select.tsx`, `src/select.css`, `src/lib/select.ts`): the button grows into the list, its moving
// edge trailing a blue smear.
const ease = easing('cubic-bezier(.22, 1, .36, 1)')
const fold = { band: 40, height: 208, time: 280, ease, chase: 100 }

test('opening, the edge runs from the band to the list\'s end and the smear trails behind it, then draws in', () => {
  const { duration, frames } = smear({ ...fold, opening: true })
  assert.equal(frames[0].edge, 0)
  assert.equal(frames.at(-1).edge, 168)
  assert.ok(duration > fold.time, 'it lingers once the edge stops')
  for (const { edge, back } of frames) assert.ok(back <= edge + 1e-9, 'the far end is behind the edge')
  const longest = Math.max(...frames.map(({ edge, back }) => edge - back))
  assert.ok(longest > 60, `it trails far enough to be seen: ${longest}`)
  assert.ok(Math.abs(frames.at(-1).edge - frames.at(-1).back) < 0.3, 'it has drawn in at the end')
})

test('closing runs the other way, and a longer chase trails further', () => {
  const { frames } = smear({ ...fold, opening: false })
  assert.equal(frames[0].edge, 168)
  assert.equal(frames.at(-1).edge, 0)
  for (const { edge, back } of frames) assert.ok(back >= edge - 1e-9)
  const reach = chase => Math.max(...smear({ ...fold, chase, opening: true }).frames.map(({ edge, back }) => edge - back))
  assert.ok(reach(100) > reach(45))
})

test('the smear lies behind the edge on either side the list grows to', () => {
  // Opening, the far end is nearer the band than the edge; closing, further from it.
  const at = (side, opening) => {
    const frames = [opening ? { edge: 100, back: 60 } : { edge: 60, back: 100 }]
    const [, from, scale] = smearFrames(frames, { band: 40, height: 208, side, opening, corner: 20 })[0].transform.match(/translateY\(([-\d.]+)px\) scaleY\(([-\d.]+)\)/).map(Number)
    return [from, from + scale * SMEAR_BOX]
  }
  // Growing down: between the far end and the edge, inside the list.
  assert.deepEqual(at('bottom', true).map(Math.round), [100, 142])
  // Growing up from a band at the bottom: mirrored.
  assert.deepEqual(at('top', true).map(Math.round), [66, 108])
  // Closing down: past the edge, reaching under the list by its corner.
  assert.deepEqual(at('bottom', false).map(Math.round), [80, 140])
  assert.equal(smearFrames([{ edge: 5, back: 5 }], { band: 40, height: 208, side: 'bottom', opening: true, corner: 20 })[0].opacity, 0)
})

test('the list reads its colours and sizes from tokens, keeps room for its ring, and is calm under reduced motion', () => {
  const css = readFileSync(new URL('../src/select.css', import.meta.url), 'utf8')
  const ui = readFileSync(new URL('../src/ui/select.tsx', import.meta.url), 'utf8')
  assert.match(css, /var\(--selected\)/)
  assert.match(css, /prefers-reduced-motion: reduce/)
  assert.match(css, new RegExp(`inset\\(-${RING_ROOM}px round calc\\(var\\(--control-radius\\) \\+ ${RING_ROOM}px\\)\\)`))
  assert.doesNotMatch(css + ui, /#[0-9a-f]{3,6}\b/i)
  assert.match(ui, /outline-selected/)
  assert.match(ui, /bg-selected/)
  assert.match(ui, /border-line/)
  assert.match(readFileSync(new URL('../src/ui.css', import.meta.url), 'utf8'), /@import "\.\/select\.css"/)
})
