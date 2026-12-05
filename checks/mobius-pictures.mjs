// Pictures of the twisted loops, for Bhargav to judge, with each place a twist may happen (`?twist=`, for these
// pictures only): for each passing example an overview and ride frames at 0, ¼, ½, ¾ and 1 lap (and 1½ on a Möbius
// strip, which brings the rider home only after two), for each refused one its page with the sentence, and one
// contact sheet with a row per example and place. Serves the existing production build of swatch on port 3197.
// With --rings, the Möbius rings instead: for each, the overview, the around view at 0°, 90°, 180° and 270°, and ride
// frames at 0, ¼, ½, ¾, 1 and 1½ laps, on their own sheet.
// Run: node checks/mobius-pictures.mjs [--rings] [folder]   (default: the plan's swatch-pictures folder)
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { EXAMPLES, build } from '../packages/cards/src/index.ts'
import { launch, wait } from './browser.mjs'

const PORT = 3197
const BASE = `http://localhost:${PORT}`
const SWATCH = fileURLToPath(new URL('../apps/swatch/', import.meta.url))
const RINGS = process.argv.includes('--rings')
const OUT = process.argv.slice(2).find(a => !a.startsWith('--')) ?? '/Users/hiddenstack/labs/brand design/platform/projects/brgv-io/swatch-pictures'
const SHEET = RINGS ? '24-mobius-ring.png' : '23-mobius-examples.png'
const SCREEN = { width: 1200, height: 860 }
const REFUSAL = { width: 420, height: 520 }

/** Each example and place: its page, its name, and what it shows. */
const EXAMPLE_ROWS = [
  { key: 'mobiusOval', id: 'mobius-oval', place: 'even', name: 'Möbius oval, even', shows: 'One half twist spread over the whole 1200 m loop, 0.15° a metre, bends and all. After one lap you ride the other face; after two you are home.' },
  { key: 'mobiusOval', id: 'mobius-oval', place: 'straights', name: 'Möbius oval, straights', shows: 'The same half twist, a quarter turn on each 400 m straight, quickest mid-straight (0.45° a metre). The bends are ridden at a steady roll.' },
  { key: 'fullTwist', id: 'full-twist', place: 'even', name: 'Full twist, even', shows: 'Two half twists, 0.3° a metre all round: the strip turns right over and closes face up, so one lap brings you home.' },
  { key: 'fullTwist', id: 'full-twist', place: 'straights', name: 'Full twist, straights', shows: 'A half turn on each straight, 0.9° a metre at the quickest, close to the 1° limit. Each bend is ridden on its edge or upside down.' },
  { key: 'mobiusCircle', id: 'mobius-circle', place: 'even', name: 'Möbius circle, even', shows: 'One 360° run, 500 m round, leaning 16° all the way, with a half twist on top: 0.36° a metre.' },
  { key: 'mobiusCircle', id: 'mobius-circle', place: 'straights', name: 'Möbius circle, straights', shows: 'A circle has no straight runs, so with this rule it cannot twist.' },
  { key: 'twistTooShort', id: 'twist-too-short', place: 'even', name: 'Refused: twist too short', shows: 'One lane, 150 m round: a half twist would turn 1.2° a metre, over the 1° limit.' },
]

const RING_ROWS = [
  { key: 'mobiusRing', id: 'mobius-ring', place: 'even', name: 'Möbius ring', shows: 'Three lanes, one 380 m circle at a 60.5 m radius, the tightest 30 m allows, leaning 21°, with one half twist: 0.47° a metre.' },
  { key: 'smallMobiusRing', id: 'small-mobius-ring', place: 'even', name: 'Small Möbius ring', shows: 'One lane, 190 m round at a 30.2 m radius, leaning 37.6°: the shortest whole-tile circle whose half twist (0.95° a metre) passes the smoothness rule.' },
]
const ROWS = RINGS ? RING_ROWS : EXAMPLE_ROWS

/** The around view's angles, in degrees. */
const TURNS = [0, 90, 180, 270]

/** The ride frames, in laps. */
const LAPS = [[0, 'Start'], [0.25, '¼ lap'], [0.5, '½ lap'], [0.75, '¾ lap'], [1, '1 lap'], [1.5, '1½ laps']]

const answers = async () => { try { return (await fetch(BASE, { signal: AbortSignal.timeout(2000) })).ok } catch { return false } }
if (await answers()) {
  console.error(`Something already answers at ${BASE}; stop it and run again.`)
  process.exit(1)
}
const server = spawn('pnpm', ['exec', 'next', 'start', '--hostname', 'localhost', '--port', String(PORT)], { cwd: SWATCH, stdio: 'ignore', detached: true })
const stopServer = () => { try { process.kill(-server.pid) } catch {} }
let page
try {
  for (let i = 0; i < 100 && !(await answers()); i++) await wait(200)
  page = await launch({ port: 9335, ...SCREEN })
  const until = async (expression, tries = 80) => {
    for (let i = 0; i < tries; i++) { if (await page.run(expression).catch(() => false)) return true; await wait(150) }
    return false
  }
  const NAV = `document.querySelector('nav[aria-label=Packages]')`
  const RIDER = `document.querySelector('[role=region][aria-label="Ride along the path"]')`
  const canvas = async () => {
    await page.run(`${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
    await wait(400)
    const clip = await page.run(`(r => ({ x: r.x, y: r.y, width: r.width, height: r.height }))(document.querySelector('[role=img]').getBoundingClientRect())`)
    return (await page.shot(clip)).png
  }
  const rest = async () => {
    let seen = NaN
    for (let i = 0; i < 60; i++) {
      await wait(120)
      const now = await page.run(`+${RIDER}.dataset.s`)
      if (now === seen) return now
      seen = now
    }
    return seen
  }
  const saved = {}
  const fileOf = (row, frame) => join(OUT, RINGS ? `24-${row.id}-${frame}.png` : `23-mobius-${row.id.replace(/^mobius-/, '')}-${row.place}-${frame}.png`)
  /** Chooses the `n`th view in the view control (ride, overview, around). */
  const chooseView = async (n, name) => {
    await page.run(`${NAV}.style.visibility = '', document.getElementById('control-view').focus()`)
    await page.press('Enter')
    await until(`document.activeElement.getAttribute('role') === 'option'`)
    for (let i = 0; i < n; i++) await page.press('ArrowDown')
    await until(`document.activeElement.textContent === '${name}'`)
    await page.press('Enter')
    await until(`document.getElementById('control-view').textContent === '${name}'`)
    await page.run(`document.querySelector('main').closest('[data-slot=scroll-area-viewport]').scrollTop = 0`)
  }
  for (const row of ROWS) {
    const card = EXAMPLES[row.key]
    const key = `${row.id} ${row.place}`
    await page.goto(`${BASE}/cards/runs/${row.id}?twist=${row.place}`)
    const built = build(card, row.place)
    if (built.problems.length) {
      await page.resize(REFUSAL.width, REFUSAL.height)
      const sentence = JSON.stringify(built.problems[0])
      if (!(await until(`document.querySelector('[role=img]')?.hidden && document.querySelector('main').innerText.includes(${sentence})`))) throw new Error(`${key} does not show its sentence`)
      await page.run(`${NAV}.style.visibility = 'hidden'`)
      await wait(300)
      const file = fileOf(row, 'refused')
      page.save(file, (await page.shot()).png)
      saved[key] = { refused: file }
      await page.resize(SCREEN.width, SCREEN.height)
      console.log(`${key}: refused, "${built.problems[0]}"`)
      continue
    }
    if (!(await until(`!!document.querySelector('[role=img]')?.dataset.backend && document.querySelector('[role=img]').dataset.twist === '${row.place}' && !!${RIDER}`))) throw new Error(`${key} is not ridden: ${await page.run(`document.querySelector('main')?.innerText.slice(0, 300)`)}`)
    const length = built.ribbon.length
    const laps = LAPS.filter(([lap]) => lap <= 1 || built.surface.swaps)
    const frames = []
    for (const [lap, caption] of laps) {
      const s = lap * length
      await page.run(`${RIDER}.scrollTop = ${Math.round(s * built.ride.scroll)}`)
      const at = await rest()
      if (Math.abs(at - s) > 0.5) throw new Error(`${key}: the ride rests at ${at} m, not ${s} m`)
      const file = fileOf(row, `lap-${lap}`)
      page.save(file, await canvas())
      frames.push({ file, caption: `${caption}, ${Math.round(s)} m` })
    }
    await chooseView(1, 'overview')
    await until(`!${RIDER}`)
    const overview = fileOf(row, 'overview')
    page.save(overview, await canvas())
    const around = []
    if (RINGS) {
      await chooseView(2, 'around')
      const AROUND = `document.querySelector('[role=region][aria-label="Turn around the path"]')`
      if (!(await until(`!!${AROUND}`))) throw new Error(`${key} has no around view`)
      for (const turn of TURNS) {
        await page.run(`${AROUND}.scrollTop = ${turn * 10}`)
        let [seen, now] = [NaN, NaN]
        for (let i = 0; i < 60 && !(now === seen && Math.abs(now - turn) < 0.5); i++) {
          await wait(120)
          ;[seen, now] = [now, await page.run(`+${AROUND}.dataset.turn`)]
        }
        if (Math.abs(now - turn) > 0.5) throw new Error(`${key}: around rests at ${now}°, not ${turn}°`)
        const file = fileOf(row, `around-${turn}`)
        page.save(file, await canvas())
        around.push({ file, caption: `Around, ${turn}°` })
      }
    }
    saved[key] = { frames: [{ file: overview, caption: 'Overview' }, ...around, ...frames], around: around.length + 1 }
    console.log(`${key}: ${length} m, ${built.surface.swaps ? 'swaps its faces' : 'no swap'}, ${frames.length} ride frames`)
  }

  // The sheet: one example and place per row, its name and what it shows above its pictures, four to a line.
  const image = file => `<img src="${pathToFileURL(file)}">`
  const grid = (frames, kind = '') => `<div class="pics ${kind}">${frames.map(f => `<figure>${image(f.file)}<figcaption>${f.caption}</figcaption></figure>`).join('')}</div>`
  const rows = ROWS.map(row => {
    const s = saved[`${row.id} ${row.place}`]
    const pictures = s.refused
      ? `<div class="pics refused">${image(s.refused)}</div>`
      : RINGS
        ? `<h3>Overview and turning around</h3>${grid(s.frames.slice(0, s.around), 'three')}<h3>Riding it</h3>${grid(s.frames.slice(s.around), 'three')}`
        : grid(s.frames)
    return `<section><h2>${row.name}</h2><p>${row.shows}</p>${pictures}</section>`
  }).join('')
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; padding: 48px; background: #0a0a0a; color: #f5f5f5; font: 40px/1.3 -apple-system, system-ui, sans-serif; width: 1504px; }
    h1 { font-size: 64px; margin: 0 0 12px; } .lede { color: #a3a3a3; margin: 0 0 48px; }
    section { margin: 0 0 64px; } h2 { font-size: 56px; margin: 0 0 6px; } p { margin: 0 0 18px; color: #d4d4d4; }
    .pics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; } figure { margin: 0; }
    .pics img { width: 100%; display: block; border: 1px solid #262626; }
    figcaption { color: #a3a3a3; font-size: 30px; margin-top: 4px; }
    .refused { grid-template-columns: 1fr; } .refused img { width: 50%; }
    .three { grid-template-columns: repeat(3, 1fr); margin-bottom: 24px; } h3 { font-size: 40px; margin: 12px 0 10px; color: #a3a3a3; }
  </style>${RINGS
    ? `<h1>Möbius rings</h1><p class="lede">2026-12-04, for Bhargav’s review. The overview looks from 30° above the ring, from the side where it stands on its edge; the around view turns once round it as you scroll; the ride follows the face it starts on.</p>`
    : `<h1>Möbius: where the twist happens</h1><p class="lede">2026-12-04, for Bhargav’s review. Even spreads a twist along the whole loop; straights puts it only on the straight runs. Frames ride the face the camera starts on.</p>`}${rows}`
  const folder = mkdtempSync(join(tmpdir(), 'brgv-sheet-'))
  const sheet = join(folder, 'sheet.html')
  writeFileSync(sheet, html)
  await page.resize(1600, SCREEN.height)
  await page.goto(pathToFileURL(sheet).href)
  await until(`[...document.images].every(i => i.complete && i.naturalWidth > 0)`)
  const height = await page.run(`Math.ceil(document.documentElement.scrollHeight)`)
  await page.resize(1600, height)
  await wait(300)
  page.save(join(OUT, SHEET), (await page.shot()).png)
  console.log(`sheet: ${join(OUT, SHEET)} (1600 × ${height})`)
} catch (why) {
  console.error(why)
  process.exitCode = 1
} finally {
  await page?.close()
  stopServer()
}
