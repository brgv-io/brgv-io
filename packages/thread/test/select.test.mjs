import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { easing } from '../src/lib/echo.ts'
import { RING_ROOM, SMEAR_BOX, narrowing, smear, smearFrames, tongue, wedge } from '../src/lib/select.ts'

// The select (`src/ui/select.tsx`, `src/select.css`, `src/lib/select.ts`): the button grows into the list, its moving
// edge trailing a blue smear.
const ease = easing('cubic-bezier(.22, 1, .36, 1)')
const fold = { band: 40, height: 208, time: 280, ease, chase: 70 }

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

test('the smear hangs from the ring\'s edge: behind it inside the ring when it grows, past it where the ring was when it folds', () => {
  const span = ({ carrier, tail }) => {
    const edge = +carrier[0].transform.match(/translateY\(([-\d.]+)px\)/)[1]
    const [, from, scale] = tail[0].transform.match(/translateY\(([-\d.]+)px\) scaleY\(([-\d.]+)\)/).map(Number)
    return [edge, edge + from, edge + from + scale * SMEAR_BOX].map(Math.round)
  }
  // The ring's edge rests 49 px down (a 40 px button and 4.5 px of ring either side) and is 100 px past that.
  // Growing: from the far end, 40 px back, to the edge.
  assert.deepEqual(span(smearFrames([{ edge: 100, back: 60 }], { rest: 49, opening: true, corner: 24.5, width: 200 })), [149, 109, 149])
  // Folding: from the corner's depth above the edge to the far end, 40 px past it.
  assert.deepEqual(span(smearFrames([{ edge: 60, back: 100 }], { rest: 49, opening: false, corner: 24.5, width: 200 })), [109, 85, 149])
  assert.equal(smearFrames([{ edge: 5, back: 5 }], { rest: 49, opening: true, corner: 24.5, width: 200 }).tail[0].opacity, 0)
})

test('folding, a smear that narrows curves in along with the ring\'s side: from where it begins to round, and never inside its corner; the brand\'s keeps the ring\'s width', () => {
  // Whole at the ring's end, then each side curving in, gently at first, to 20% narrower at the far end.
  const points = wedge(0.2).match(/polygon\((.*)\)/)[1].split(', ').map(p => p.split(' ').map(parseFloat))
  assert.deepEqual(points.slice(0, 2), [[0, 0], [100, 0]])
  const right = points.slice(2, 10)
  assert.deepEqual(right.at(-1), [80, 100])
  // Gently at first: an eighth of the way down it has lost a sixty-fourth of what it will.
  assert.ok(Math.abs(right[0][0] - (100 - 20 / 64)) < 0.01 && right[0][1] === 12.5)
  for (let i = 1; i < right.length; i++) assert.ok(right[i - 1][0] - right[i][0] > (i > 1 ? right[i - 2][0] - right[i - 1][0] : 0), 'it curves in faster as it goes')
  assert.deepEqual(points.at(-1), [20 / 64, 12.5].map(n => +n.toFixed(2)))
  // A long smear narrows as every smear does; a short one less, so that its side stays outside the ring's corner.
  assert.equal(narrowing({ reach: 180, corner: 24.5, width: 391, taper: 0.4 }), 0.2)
  const short = narrowing({ reach: 40, corner: 24.5, width: 391, taper: 0.4 })
  assert.ok(short < 0.2)
  // At every depth beside the corner, the smear's side is no further in than the corner's own curve.
  for (const reach of [30, 40, 60, 100, 180]) {
    const share = narrowing({ reach, corner: 24.5, width: 391, taper: 0.4 })
    for (let d = 1; d <= 24; d++) assert.ok(share * 391 * (d / reach) ** 2 <= 24.5 - Math.sqrt(24.5 ** 2 - d ** 2) + 1e-9, `reach ${reach}, depth ${d}`)
  }
  // The brand's smear does not narrow (2026-12-16): it is as wide as the ring to its far end.
  assert.equal(narrowing({ reach: 180, corner: 24.5, width: 391 }), 0)
  assert.match(wedge(0), /^polygon\(0 0, 100% 0, 100\.00% 12\.5%.*0\.00% 12\.5%\)$/)
  const folding = smearFrames([{ edge: 100, back: 180 }], { rest: 49, opening: false, corner: 20, width: 200 }).tail[0]
  assert.equal(folding.clipPath, wedge(narrowing({ reach: 100, corner: 20, width: 200 })))
  assert.equal('clipPath' in smearFrames([{ edge: 100, back: 20 }], { rest: 49, opening: true, corner: 20, width: 200 }).tail[0], false)
})

test('the smear is kept to the ring\'s shape when it grows, and off it when it folds, so it never lies on the list or the button', () => {
  // The ring's shape above its edge, 200 px wide with 24 px corners.
  const shape = 'M0 -10000H200V-24A24 24 0 0 1 176 0H24A24 24 0 0 1 0 -24Z'
  assert.equal(tongue({ width: 200, corner: 24, inside: true }), `path("${shape}")`)
  assert.equal(tongue({ width: 200, corner: 24, inside: false }), `path(evenodd, "M0 -10000H200V10000H0Z${shape}")`)
  const lib = readFileSync(new URL('../src/lib/select.ts', import.meta.url), 'utf8')
  assert.match(lib, /clipPath: tongue\(\{ width, corner: round, inside: opening \}\)/)
})

test('the ring is what smears: it moves with the list, as its outline is drawn, and its smear is an outlined thing\'s', () => {
  const lib = readFileSync(new URL('../src/lib/select.ts', import.meta.url), 'utf8')
  assert.match(lib, /box\.outlineOffset/)
  assert.match(lib, /box\.outlineWidth/)
  assert.match(lib, /gradient\('var\(--selected\)', opening \? 'bottom' : 'top', feel\.peak \* feel\.quiet\)/)
  assert.match(readFileSync(new URL('../src/select.css', import.meta.url), 'utf8'), /\[data-slot="select-ring"\] \{[^}]*border-color: var\(--selected\)/)
})

test('shut, the ring fades off the button in the time of a small answer; it does not vanish', () => {
  const lib = readFileSync(new URL('../src/lib/select.ts', import.meta.url), 'utf8')
  assert.match(lib, /ring\.animate\(\[\{ opacity: 1 \}, \{ opacity: 0 \}\], \{ duration: \(msOf\(box, '--time-quick'\)/)
  assert.match(lib, /gone\.then\(\(\) => room\.remove\(\)\)/)
})

test('a list closed while its opening smear is still drawing in gets its closing smear: only the edge counts as turning back', () => {
  const lib = readFileSync(new URL('../src/lib/select.ts', import.meta.url), 'utf8')
  assert.match(lib, /const turning = before\?\.card\.playState === 'running'/)
})

test('the list reads its colours and sizes from tokens, keeps room for its ring, and is calm under reduced motion', () => {
  const css = readFileSync(new URL('../src/select.css', import.meta.url), 'utf8')
  const ui = readFileSync(new URL('../src/ui/select.tsx', import.meta.url), 'utf8')
  assert.match(readFileSync(new URL('../src/lib/select.ts', import.meta.url), 'utf8'), /gradient\('var\(--selected\)'/)
  assert.match(css, /--select-chase: var\(--time-chase\)/)
  assert.match(css, /prefers-reduced-motion: reduce/)
  assert.match(css, new RegExp(`inset\\(-${RING_ROOM}px round calc\\(var\\(--control-radius\\) \\+ ${RING_ROOM}px\\)\\)`))
  assert.doesNotMatch(css + ui, /#[0-9a-f]{3,6}\b/i)
  assert.match(ui, /outline-selected/)
  assert.match(ui, /bg-selected/)
  assert.match(ui, /border-line/)
  assert.match(readFileSync(new URL('../src/ui.css', import.meta.url), 'utf8'), /@import "\.\/select\.css"/)
})
