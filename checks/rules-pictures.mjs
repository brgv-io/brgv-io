// Pictures of the world's rules, for Bhargav to judge: for each passing example card an overview and two ride frames
// (on the straight before its main bend, and in the middle of it), for each refused one its page with the sentences,
// and one contact sheet with a row per example. Serves the existing production build of swatch on port 3198.
// Run: node checks/rules-pictures.mjs [folder]   (default: the plan's swatch-pictures folder)
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { EXAMPLES, build, widthOf } from '../packages/cards/src/index.ts'
import { launch, wait } from './browser.mjs'

const PORT = 3198
const BASE = `http://localhost:${PORT}`
const SWATCH = fileURLToPath(new URL('../apps/swatch/', import.meta.url))
const OUT = process.argv[2] ?? '/Users/hiddenstack/labs/brand design/platform/projects/brgv-io/swatch-pictures'
const SHEET = '22-rules-examples.png'
const SCREEN = { width: 1200, height: 860 }
const REFUSAL = { width: 420, height: 520 }

/** Each example: its page, its name, and the rules it shows. */
const ROWS = [
  { key: 'testS', id: 'test-s', name: 'Test S', shows: 'Smooth bends: each joint eased over 50 m. The lean leads and rolls through flat. Room to ease: the 50 m straight is exactly enough.' },
  { key: 'longSweep', id: 'long-sweep', name: 'Long sweep', shows: 'A 286 m radius leans only 4.6°. The change is small, so it eases over the shortest ease, 20 m.' },
  { key: 'hairpin', id: 'hairpin', name: 'Hairpin at the limit', shows: 'Tightest bend: a 60.5 m radius, the least 30 m allows is 60 m. It leans 21°.' },
  { key: 'chicane', id: 'chicane', name: 'Chicane', shows: 'Room to ease: 50 m between the turns, the least the rule allows. The lean never settles between them.' },
  { key: 'oval', id: 'oval', name: 'Oval loop', shows: 'Loops close: one whole turn, and the seam where the end meets the start is eased like any joint.' },
  { key: 'narrow', id: 'narrow', name: 'Narrow path', shows: 'Fit the grid: 1 lane, 10 m. The camera comes in to 10 m behind, 4 m up. Two hairpins of 32 m radius lean 31°.' },
  { key: 'wide', id: 'wide', name: 'Wide path', shows: 'Fit the grid: 5 lanes, 50 m. The camera stands back to 50 m behind, 20 m up, looking 65 m ahead.' },
  { key: 'grownToFit', id: 'grown-to-fit', name: 'Grown to fit', shows: 'Tightest bend: a 180° turn in 100 m is a 32 m radius; 30 m wide needs 60 m, so the path grows to 100, 190, 100 m.' },
  { key: 'noRoom', id: 'no-room', name: 'Refused: no room', shows: 'Room to ease: 10 m between a left and a right turn; they need 50 m.' },
]

/** Where the ride frames are taken: half way along the straight before the main bend, and in the bend's middle. */
function framesOf(card) {
  const main = card.runs.reduce((best, run, i) => (Math.abs(run.turn) > Math.abs(card.runs[best].turn) ? i : best), 0)
  const start = card.runs.slice(0, main).reduce((sum, run) => sum + run.long, 0)
  return { before: start - (card.runs[main - 1]?.long ?? 0) / 2, bend: start + card.runs[main].long / 2 }
}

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
  page = await launch({ port: 9334, ...SCREEN })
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
    for (let i = 0; i < 40; i++) {
      await wait(120)
      const now = await page.run(`+${RIDER}.dataset.s`)
      if (now === seen) return now
      seen = now
    }
    return seen
  }
  const saved = {}
  const save = (name, png) => {
    const file = join(OUT, `22-rules-${name}.png`)
    page.save(file, png)
    return file
  }
  for (const row of ROWS) {
    const card = EXAMPLES[row.key]
    await page.goto(`${BASE}/cards/runs/${row.id}`)
    if (build(card).problems.length) {
      // At a phone's width, so the sentences are large in the sheet.
      await page.resize(REFUSAL.width, REFUSAL.height)
      await until(`document.querySelector('[role=img]')?.hidden && !!document.querySelector('main ul li')`)
      await page.run(`${NAV}.style.visibility = 'hidden'`)
      await wait(300)
      saved[row.id] = { refused: save(`${row.id}-refused`, (await page.shot()).png) }
      await page.resize(SCREEN.width, SCREEN.height)
      continue
    }
    if (!(await until(`!!document.querySelector('[role=img]')?.dataset.backend && !!${RIDER}`))) throw new Error(`${row.id} is not ridden: ${await page.run(`document.querySelector('main')?.innerText.slice(0, 300)`)}`)
    const { before, bend } = framesOf(build(card).laid ?? card)
    const files = {}
    for (const [name, s] of [['before', before], ['bend', bend]]) {
      await page.run(`${RIDER}.scrollTop = ${Math.round(s * 10)}`)
      const at = await rest()
      if (Math.abs(at - s) > 0.5) throw new Error(`${row.id}: the ride rests at ${at} m, not ${s} m`)
      files[name] = save(`${row.id}-${name}`, await canvas())
    }
    await page.run(`${NAV}.style.visibility = '', document.getElementById('control-view').focus()`)
    await page.press('Enter')
    await until(`document.activeElement.getAttribute('role') === 'option'`)
    await page.press('ArrowDown')
    await until(`document.activeElement.textContent === 'overview'`)
    await page.press('Enter')
    await until(`!${RIDER} && document.getElementById('control-view').textContent === 'overview'`)
    await page.run(`document.querySelector('main').closest('[data-slot=scroll-area-viewport]').scrollTop = 0`)
    files.overview = save(`${row.id}-overview`, await canvas())
    saved[row.id] = files
    console.log(`${row.id}: before ${before} m, bend ${bend} m, ${widthOf(card.lanes)} m wide`)
  }

  // The sheet: one example per row, its name and the rules it shows above the pictures.
  const image = file => `<img src="${pathToFileURL(file)}">`
  const rows = ROWS.map(row => {
    const s = saved[row.id]
    const pictures = s.refused
      ? `<div class="pics refused">${image(s.refused)}</div>`
      : `<div class="pics">${image(s.overview)}${image(s.before)}${image(s.bend)}</div><div class="caps"><span>Overview</span><span>Before the bend</span><span>In the bend</span></div>`
    return `<section><h2>${row.name}</h2><p>${row.shows}</p>${pictures}</section>`
  }).join('')
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; padding: 48px; background: #0a0a0a; color: #f5f5f5; font: 40px/1.3 -apple-system, system-ui, sans-serif; width: 1504px; }
    h1 { font-size: 64px; margin: 0 0 12px; } .lede { color: #a3a3a3; margin: 0 0 48px; }
    section { margin: 0 0 56px; } h2 { font-size: 56px; margin: 0 0 6px; } p { margin: 0 0 18px; color: #d4d4d4; }
    .pics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; } .pics img { width: 100%; display: block; border: 1px solid #262626; }
    .refused { grid-template-columns: 1fr; } .refused img { width: 60%; }
    .caps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; color: #a3a3a3; font-size: 30px; margin-top: 6px; }
  </style><h1>The world’s rules: examples</h1><p class="lede">Proposal, 2026-12-04. Each card says only where its path goes; the rules decide how.</p>${rows}`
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
