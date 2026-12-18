import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chased, chaser, easing, feel, gradient, narrowed, paint, shade, showing, smear, solid, veil } from '../src/lib/echo.ts'

// The echo (`src/lib/echo.ts`), as the echo study settled it (2026-12-15): one smear for every component. Its far end
// chases the thing, so it trails furthest while the thing is fastest and has drawn in a moment after it stops, with
// nothing overshooting and nothing left over, whatever the journey.
const EASE = 'cubic-bezier(.22,1,.36,1)'
const CHASE = 100
const journeys = [
  { distance: 24, time: 420, ease: EASE },
  { distance: 48, time: 420, ease: EASE },
  { distance: 1280, time: 420, ease: EASE },
  { distance: 80, time: 420, ease: 'linear' },
]

test('an easing follows its curve from 0 to 1 and never passes the end', () => {
  const ease = easing(EASE)
  assert.equal(ease(0), 0)
  assert.equal(ease(1), 1)
  assert.ok(Math.abs(easing('cubic-bezier(.65,0,.35,1)')(0.5) - 0.5) < 1e-6)
  for (let u = 0; u < 1; u += 0.01) assert.ok(ease(u) <= ease(u + 0.01) && ease(u + 0.01) <= 1)
})

test('the settled look (2026-12-16): faint, as wide as the thing to its far end, and as strong for a thing that is only outlined', () => {
  assert.equal(feel.peak, 0.55)
  assert.equal(feel.taper, 0)
  assert.equal(feel.quiet, 1)
  assert.equal(feel.fade, 10)
})

test('a smear is brightest against the thing and gone at its far end', () => {
  assert.equal(shade(0), 0)
  assert.ok(Math.abs(shade(1) - feel.peak) < 1e-9)
  assert.ok(Math.abs(shade(1, 0.38) - 0.38) < 1e-9)
  for (let s = 0; s < 1; s += 0.05) assert.ok(shade(s) < shade(s + 0.05))
  // Strong over most of its length: half way along it already shows most of its strength.
  assert.ok(shade(0.5, 0.95) > 0.75)
  assert.ok(shade(0.5) > feel.peak / 2)
  assert.equal(shade(-1), 0)
  assert.equal(shade(2), shade(1))
})

test('a short smear fades as it shortens, so it goes without a step', () => {
  assert.equal(showing(0), 0)
  assert.equal(showing(5), 0.5)
  assert.equal(showing(-5), 0.5)
  assert.equal(showing(10), 1)
  assert.equal(showing(300), 1)
})

test('the far end stays behind the thing, never passes it, and has drawn in a moment after it stops', () => {
  for (const journey of journeys) {
    const { duration, away, gaps } = smear(journey, CHASE)
    assert.equal(away.length, gaps.length)
    assert.equal(away[0], journey.distance)
    assert.equal(away.at(-1), 0)
    assert.equal(gaps[0], 0)
    assert.equal(gaps.at(-1), 0)
    for (const gap of gaps) assert.ok(gap >= -1e-9 && gap <= journey.distance + 1e-9, `the smear is ${gap}px long`)
    assert.ok(duration > journey.time, 'it lingers once the thing stops')
    assert.ok(duration <= journey.time + 20 * CHASE, 'and not for long')
    assert.ok(Math.max(...gaps) > journey.distance * 0.2, `it trails far enough to be seen: ${Math.max(...gaps)}`)
  }
})

test('a longer chase trails further, and a faster thing trails further', () => {
  const longest = (journey, chase) => Math.max(...smear(journey, chase).gaps)
  assert.ok(longest(journeys[1], 150) > longest(journeys[1], 100))
  assert.ok(longest(journeys[1], 100) > longest(journeys[1], 45))
  assert.ok(longest(journeys[2], CHASE) > longest(journeys[1], CHASE))
})

test('at an even pace the smear is as long as the thing goes in one chase', () => {
  // A lag that closes 1/chase of the gap every millisecond settles at speed times chase behind.
  const { leads, backs } = chased(t => t * 0.5, 2000, CHASE)
  assert.ok(Math.abs(leads[1500] - backs[1500] - 0.5 * CHASE) < 1)
})

test('moved by hand, the far end does the same: it trails on the side the thing comes from and draws in', () => {
  const far = chaser(CHASE)
  far.rest(40)
  assert.equal(far.step(40, 16), 0)
  let gap = 0
  // Moved on at half a px a millisecond, in frames: it settles a chase's worth behind.
  for (let x = 40, i = 0; i < 120; i++) gap = far.step((x += 8), 16)
  assert.ok(Math.abs(gap - 0.5 * CHASE) < 2, `it trails ${gap}px`)
  // Back the other way, it trails on the other side.
  for (let x = 1000, i = 0; i < 120; i++) gap = far.step((x -= 8), 16)
  assert.ok(gap < -40)
  // Stopped, it draws in.
  const stopped = 1000 - 8 * 120
  for (let i = 0; i < 60; i++) gap = far.step(stopped, 16)
  assert.ok(Math.abs(gap) < 0.3)
})

test('it is painted as a gradient of the thing\'s colour, in the strengths `shade` gives', () => {
  const css = gradient('var(--selected)', 'right')
  assert.match(css, /^linear-gradient\(to right, color-mix\(in srgb, var\(--selected\) 0\.0%, transparent\) 0%/)
  assert.match(css, /color-mix\(in srgb, var\(--selected\) 55\.0%, transparent\) 100%\)$/)
  assert.ok(css.includes(`${(shade(0.5) * 100).toFixed(1)}%, transparent) 50%`))
  // Under the thing's own round corner it keeps its full strength.
  const round = gradient('white', 'left', 0.38, 16)
  assert.match(round, /white 38\.0%, transparent\) calc\(\(100% - 16px\) \* 1\), color-mix\(in srgb, white 38\.0%, transparent\) 100%\)$/)
  // A veil is the same the other way round: the ground, clear where the smear is strongest.
  const over = veil('black', 'bottom')
  assert.match(over, /^linear-gradient\(to bottom, color-mix\(in srgb, black 100\.0%, transparent\) 0%/)
  assert.match(over, /black 45\.0%, transparent\) 100%\)$/)
})

test('a smear given a taper is narrower at its far end, across the way it travels, on whichever side it trails; the brand\'s is not cut', () => {
  assert.equal(narrowed('right', 0.4), 'polygon(0 20.0%, 100% 0, 100% 100%, 0 80.0%)')
  assert.equal(narrowed('left', 0.4), 'polygon(0 0, 100% 20.0%, 100% 80.0%, 0 100%)')
  assert.equal(narrowed('bottom', 0.4), 'polygon(20.0% 0, 80.0% 0, 100% 100%, 0 100%)')
  assert.equal(narrowed('top', 0.4), 'polygon(0 0, 100% 0, 80.0% 100%, 20.0% 100%)')
  assert.equal(narrowed('right', 0), 'none')
  assert.equal(narrowed('right'), 'none')
})

test('a thing smears in its own colour: its fill, or its edge\'s if it is only outlined, and the quiet grey for a faint edge', () => {
  assert.equal(solid('rgb(61, 112, 255)'), 1)
  assert.equal(solid('rgba(255, 255, 255, 0.1)'), 0.1)
  assert.equal(solid('oklch(1 0 0 / 0.1)'), 0.1)
  assert.equal(solid('oklch(1 0 0 / 10%)'), 0.1)
  assert.equal(solid('color(srgb 1 1 1 / 0.8)'), 0.8)
  assert.equal(solid('rgba(0, 0, 0, 0)'), 0)
  assert.equal(solid('transparent'), 0)
  const box = (backgroundColor, borderTopColor, borderTopWidth = '1px') => ({ backgroundColor, borderTopColor, borderTopWidth })
  // The switch's thumb: white, no edge.
  assert.deepEqual(paint(box('rgb(255, 255, 255)', 'rgb(255, 255, 255)', '0px')), { colour: 'rgb(255, 255, 255)', peak: feel.peak })
  // The wheel menu's lens: a blue line around a dark face.
  assert.deepEqual(paint(box('rgb(20, 20, 20)', 'rgb(61, 112, 255)')), { colour: 'rgb(61, 112, 255)', peak: feel.peak * feel.quiet })
  // A card or a dialog: a hairline too faint to smear.
  assert.deepEqual(paint(box('rgb(0, 0, 0)', 'oklch(1 0 0 / 0.1)')), { colour: feel.plain, peak: feel.peak * feel.quiet })
  // Neither edge nor fill.
  assert.deepEqual(paint(box('rgba(0, 0, 0, 0)', 'rgb(0, 0, 0)', '0px')), { colour: feel.plain, peak: feel.peak * feel.quiet })
  // What is asked for is taken instead.
  assert.deepEqual(paint(box('rgb(0, 0, 0)', 'oklch(1 0 0 / 0.1)'), { colour: 'red', strength: 0.5 }), { colour: 'red', peak: 0.5 * feel.quiet })
})

test('nothing in thread keeps an echo of its own: each takes the smear from lib/echo.ts', async () => {
  const { readFileSync } = await import('node:fs')
  const read = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
  for (const file of ['lib/arrive.ts', 'lib/trail.ts', 'lib/select.ts', 'lib/card.ts', 'ui/switch.tsx', 'ui/slider.tsx', 'ui/scroll-area.tsx']) {
    assert.match(read(file), /from ['"]@brgv\/thread\/lib\/(echo|arrive)['"]/, `${file} does not take the smear`)
  }
  // No outlines, no copies, no springs and ropes.
  for (const file of ['lib/echo.ts', 'lib/arrive.ts', 'lib/trail.ts', 'lib/card.ts', 'lib/switch.ts', 'ui/switch.tsx', 'ui/card.tsx']) {
    assert.doesNotMatch(read(file), /\bfollow\(|\bstiffness\(|\bburst\(|\bstrength\(i|ECHO\.count/, file)
  }
  // The card neither hops nor echoes when pressed, and no outlines close in on it.
  assert.doesNotMatch(read('lib/card.ts'), /export function (press|open|converge)\b/)
})
