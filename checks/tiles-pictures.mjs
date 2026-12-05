// Pictures of the tiles layer, for Bhargav to judge, and its cost measured against the strip: the test S and the
// Möbius ring as tiles and as a strip, each trial effect over time, a close-up of tiles on a banked bend touching and
// with a small gap, and a table of what each costs, on one contact sheet for a phone. Serves the existing production
// build of swatch on port 3196.
// The measuring rides a card for a few seconds of scripted scrolling in headless Chromium, as tiles and as a strip,
// with the CPU as it is and slowed 4 times (a stand-in for a phone), and once more on WebGL 2. Headless numbers are
// indicative only, not a real device's.
// Run: node checks/tiles-pictures.mjs [--no-measure] [folder]   (default: the plan's swatch-pictures folder)
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { EXAMPLES, bankOf, build, twistOf } from '../packages/cards/src/index.ts'
import { ribbon } from '../packages/loom/src/index.ts'
import { TILE_THICKNESS } from '../packages/motifs/src/index.ts'
import { launch, wait } from './browser.mjs'

const PORT = 3196
const BASE = process.env.BASE ?? `http://localhost:${PORT}`
const SWATCH = fileURLToPath(new URL('../apps/swatch/', import.meta.url))
const MEASURE = !process.argv.includes('--no-measure')
const OUT = process.argv.slice(2).find(a => !a.startsWith('--')) ?? '/Users/hiddenstack/labs/brand design/platform/projects/brgv-io/swatch-pictures'
const SCREEN = { width: 1200, height: 860 }
const file = name => join(OUT, `25-tiles-${name}.png`)

/** Made only to measure: a winding path of 4.9 km, five lanes wide, that passes every rule. */
const STRESS = { kind: 'runs', lanes: 5, runs: [{ long: 100, turn: 0 }, ...Array.from({ length: 6 }, () => [{ long: 300, turn: 75 }, { long: 100, turn: 0 }, { long: 300, turn: -75 }, { long: 100, turn: 0 }]).flat()] }
const CARDS = [
  { name: 'Test S', path: '/cards/runs/test-s', card: EXAMPLES.testS },
  { name: 'Möbius ring', path: '/cards/runs/mobius-ring', card: EXAMPLES.mobiusRing },
  { name: 'Stress, 4.9 km × 5 lanes', path: `/cards/runs/test-s?card=${encodeURIComponent(JSON.stringify(STRESS))}`, card: STRESS },
]
/** Scripted scrolling: pixels a frame (10 px a metre), back and forth between the ends, for so many seconds. */
const SCROLL = { pixels: 20, seconds: 3 }
const GAP = 0.25
/** Frames drawn back to back to time the GPU. */
const THROUGHPUT = 60

const answers = async () => { try { return (await fetch(BASE, { signal: AbortSignal.timeout(2000) })).ok } catch { return false } }
let server = null
if (!process.env.BASE) {
  if (await answers()) {
    console.error(`Something already answers at ${BASE}; stop it and run again.`)
    process.exit(1)
  }
  server = spawn('pnpm', ['exec', 'next', 'start', '--hostname', 'localhost', '--port', String(PORT)], { cwd: SWATCH, stdio: 'ignore', detached: true })
}
const stopServer = () => { try { if (server) process.kill(-server.pid) } catch {} }
let page
try {
  for (let i = 0; i < 100 && !(await answers()); i++) await wait(200)
  page = await launch({ port: 9336, ...SCREEN })
  const until = async (expression, tries = 80) => {
    for (let i = 0; i < tries; i++) { if (await page.run(expression).catch(() => false)) return true; await wait(150) }
    return false
  }
  const NAV = `document.querySelector('nav[aria-label=Packages]')`
  const BOX = `document.querySelector('[role=img]')`
  const RIDER = `document.querySelector('[role=region][aria-label="Ride along the path"]')`
  const AROUND = `document.querySelector('[role=region][aria-label="Turn around the path"]')`
  const open = async path => {
    await page.goto(`${BASE}${path}`)
    if (!(await until(`!!${BOX}?.dataset.backend && !!${BOX}?.dataset.draw`, 200))) throw new Error(`${path} is not drawn: ${await page.run(`document.querySelector('main')?.innerText.slice(0, 300)`)}`)
    await wait(300)
  }
  const clip = () => page.run(`(r => ({ x: r.x, y: r.y, width: r.width, height: r.height }))(${BOX}.getBoundingClientRect())`)
  /** The canvas alone: the menu's kept level and the focus ring hidden. */
  const canvas = async () => {
    await page.run(`${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
    await wait(300)
    return (await page.shot(await clip())).png
  }
  /** Chooses `value` in the select control `key`, by keyboard as a person would. */
  const choose = async (key, value) => {
    const control = `document.getElementById('control-${key}')`
    for (let attempt = 0; attempt < 10 && !(await page.run(`${control}.textContent === '${value}'`)); attempt++) {
      await page.run(`${NAV}.style.visibility = '', ${control}.focus()`)
      await page.press('Enter')
      if (!(await until(`document.activeElement.getAttribute('role') === 'option'`, 20))) continue
      for (let i = 0; i < 6 && !(await page.run(`document.activeElement.textContent === '${value}'`)); i++) { await page.press('ArrowDown'); await wait(60) }
      await page.press('Enter')
      await until(`${control}.textContent === '${value}'`, 20)
    }
    if (!(await page.run(`${control}.textContent === '${value}'`))) throw new Error(`${key} could not be set to ${value}`)
    await page.run(`document.querySelector('main').closest('[data-slot=scroll-area-viewport]').scrollTop = 0, document.activeElement?.blur()`)
    await until(`${BOX}.dataset.settled === 'true'`, 40)
  }
  /** Rides to `s` metres and waits until the camera rests there. */
  const rideTo = async s => {
    await page.run(`${RIDER}.scrollTop = ${Math.round(s * 10)}`)
    for (let i = 0, seen = NaN; i < 60; i++) {
      await wait(120)
      const now = await page.run(`+${RIDER}.dataset.s`)
      if (now === seen && Math.abs(now - s) < 0.5) return
      seen = now
    }
    throw new Error(`the ride does not rest at ${s} m`)
  }
  const turnTo = async turn => {
    await page.run(`${AROUND}.scrollTop = ${turn * 10}`)
    await until(`Math.abs(+${AROUND}.dataset.turn - ${turn}) < 0.01`, 60)
  }

  // Tiles against the strip: the test S from above and in its first bend; the Möbius ring from above, a quarter round,
  // and ridden half a lap.
  const pair = []
  const shoot = async (name, caption) => {
    const f = file(name)
    page.save(f, await canvas())
    return { file: f, caption }
  }
  for (const draw of ['tiles', 'strip']) {
    await open('/cards/runs/test-s')
    await choose('draw', draw)
    await rideTo(110)
    pair.push({ row: 's', ...(await shoot(`test-s-${draw}-bend`, `${draw}, riding the bend, 110 m`)) })
    await choose('view', 'overview')
    pair.push({ row: 's', ...(await shoot(`test-s-${draw}-overview`, `${draw}, overview`)) })
    await open('/cards/runs/mobius-ring')
    await choose('draw', draw)
    await rideTo(190)
    pair.push({ row: 'ring', ...(await shoot(`mobius-ring-${draw}-ride-half`, `${draw}, riding at ½ lap`)) })
    await choose('view', 'overview')
    pair.push({ row: 'ring', ...(await shoot(`mobius-ring-${draw}-overview`, `${draw}, overview`)) })
    await choose('view', 'around')
    await turnTo(90)
    pair.push({ row: 'ring', ...(await shoot(`mobius-ring-${draw}-around-90`, `${draw}, around 90°`)) })
    console.log(`${draw}: test S and Möbius ring`)
  }

  // Each trial effect as four frames over time: the build from above, as it plays; lift and fade while riding on.
  const effects = {}
  await open('/cards/runs/test-s')
  await choose('view', 'overview')
  {
    const frames = []
    // Chosen by keyboard; letting go of the list scrolls the page to the control, so it is scrolled back at once.
    await page.run(`document.getElementById('control-effect').focus()`)
    await page.press('Enter')
    await until(`document.activeElement.getAttribute('role') === 'option'`, 20)
    await page.press('ArrowDown')
    await until(`document.activeElement.textContent === 'build'`, 20)
    await page.press('Enter')
    await page.run(`document.querySelector('main').closest('[data-slot=scroll-area-viewport]').scrollTop = 0, ${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
    const area = await clip()
    for (const at of [0.15, 0.55, 0.95]) {
      await until(`+${BOX}.dataset.clock >= ${at}`, 100)
      const before = await page.run(`+${BOX}.dataset.clock`)
      const png = (await page.shot(area)).png
      const after = await page.run(`+${BOX}.dataset.clock`)
      const f = file(`effect-build-${frames.length}`)
      page.save(f, png)
      frames.push({ file: f, caption: `${((before + after) / 2).toFixed(1)} s` })
    }
    if (!(await until(`${BOX}.dataset.settled === 'true'`, 60))) throw new Error('the build does not settle')
    await wait(200)
    const f = file('effect-build-3')
    page.save(f, (await page.shot(area)).png)
    frames.push({ file: f, caption: `settled, ${await page.run(`${BOX}.dataset.clock`)} s` })
    effects.build = frames
  }
  for (const effect of ['lift', 'fade']) {
    await open('/cards/runs/test-s')
    await choose('effect', effect)
    const frames = []
    for (const s of [0, 40, 80, 120]) {
      await rideTo(s)
      frames.push(await shoot(`effect-${effect}-${s}`, `${s} m`))
    }
    effects[effect] = frames
  }
  const none = []
  await open('/cards/runs/test-s')
  for (const s of [0, 40, 80, 120]) {
    await rideTo(s)
    none.push(await shoot(`effect-none-${s}`, `${s} m`))
  }
  console.log('effects: build, lift, fade')

  // Close-up: a banked bend, the tiles touching and with a small gap, at twice the pixels.
  const close = []
  await page.send('Emulation.setDeviceMetricsOverride', { ...SCREEN, deviceScaleFactor: 2, mobile: false })
  for (const gap of [0, GAP]) {
    await open(`/cards/runs/test-s${gap ? `?gap=${gap}` : ''}`)
    await rideTo(120)
    await page.run(`${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
    await wait(300)
    const c = await clip()
    const f = file(`close-gap-${gap}`)
    page.save(f, (await page.shot({ x: c.x + c.width * 0.3, y: c.y + c.height * 0.5, width: c.width * 0.45, height: c.height * 0.5 })).png)
    close.push({ file: f, caption: gap ? `gap ${gap} m` : 'gap 0, touching' })
  }
  await page.send('Emulation.setDeviceMetricsOverride', { ...SCREEN, deviceScaleFactor: 1, mobile: false })
  console.log('close-ups: gap 0 and', GAP)

  // What it costs: each card ridden for a few seconds as tiles and as a strip, at full speed and with the CPU slowed
  // 4 times, and on WebGL 2.
  const rows = []
  /** How long each card's strip mesh takes to make in the card's build (ribbon(), in Node, at full speed), in ms. */
  const meshes = {}
  if (MEASURE) {
    const median = values => { const v = [...values].sort((a, b) => a - b); return v.length ? v[v.length >> 1] : NaN }
    const worst = values => (values.length ? Math.max(...values) : NaN)
    const ride = async () => page.run(`(async () => {
      const box = ${BOX}, layer = ${RIDER}, stage = box.stage, renderer = stage.renderer
      const device = renderer.backend.device, gl = renderer.backend.gl
      const costs = [], calls = [], triangles = [], intervals = []
      const render = renderer.render.bind(renderer)
      renderer.render = (scene, camera) => {
        const start = performance.now()
        const made = render(scene, camera)
        calls.push(renderer.info.render.drawCalls)
        triangles.push(renderer.info.render.triangles)
        if (device) device.queue.onSubmittedWorkDone().then(() => costs.push(performance.now() - start))
        else { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); costs.push(performance.now() - start) }
        return made
      }
      let [last, direction] = [0, 1]
      const began = performance.now()
      await new Promise(done => {
        const tick = now => {
          if (last) intervals.push(now - last)
          last = now
          const end = layer.scrollHeight - layer.clientHeight
          if (layer.scrollTop + ${SCROLL.pixels} * direction > end || layer.scrollTop + ${SCROLL.pixels} * direction < 0) direction = -direction
          layer.scrollTop += ${SCROLL.pixels} * direction
          if (now - began < ${SCROLL.seconds * 1000}) requestAnimationFrame(tick)
          else done()
        }
        requestAnimationFrame(tick)
      })
      await new Promise(done => setTimeout(done, 500))
      renderer.render = render
      return { costs, calls, triangles, intervals }
    })()`)
    // Back to the start, where most of a winding path is in sight; then frames drawn back to back, with no waiting for
    // the screen, until the GPU has finished them all: the GPU's time a frame.
    const throughput = async () => {
      await page.run(`${RIDER}.scrollTop = 0`)
      await until(`+${RIDER}.dataset.s === 0`, 60)
      await wait(300)
      return page.run(`(async () => {
        const stage = ${BOX}.stage, renderer = stage.renderer
        const device = renderer.backend.device, gl = renderer.backend.gl
        const finish = () => (device ? device.queue.onSubmittedWorkDone() : gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)))
        renderer.render(stage.scene, stage.camera)
        await finish()
        const began = performance.now()
        for (let i = 0; i < ${THROUGHPUT}; i++) renderer.render(stage.scene, stage.camera)
        await finish()
        return { each: (performance.now() - began) / ${THROUGHPUT} }
      })()`)
    }
    const measure = async (card, draw, rate, webgl) => {
      if (webgl) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'delete Navigator.prototype.gpu' })
      await page.send('Emulation.setCPUThrottlingRate', { rate })
      await open(`${card.path}${card.path.includes('?') ? '&' : '?'}measure`)
      await choose('draw', draw)
      await wait(800)
      const backend = await page.run(`${BOX}.dataset.backend`)
      const drawnIn = +(await page.run(`${BOX}.dataset.drawnIn`))
      const tiles = +(await page.run(`${BOX}.dataset.tiles`))
      const seen = await ride()
      const back = await throughput()
      await page.send('Emulation.setCPUThrottlingRate', { rate: 1 })
      return { backend, drawnIn, tiles, calls: [median(seen.calls), worst(seen.calls)], triangles: worst(seen.triangles), frame: [median(seen.intervals), worst(seen.intervals)], cost: [median(seen.costs), worst(seen.costs)], frames: seen.intervals.length, gpu: back }
    }
    for (const card of CARDS) {
      // The strip's mesh is made in the card's build, so its time on the CPU is ribbon() as well as makeRibbon.
      const built = build(card.card)
      const size = { width: built.ribbon.width, thickness: TILE_THICKNESS, bank: bankOf(card.card), twist: twistOf(card.card) }
      ribbon(built.path, size)
      const started = performance.now()
      ribbon(built.path, size)
      const ribbonMs = performance.now() - started
      for (const [rate, webgl] of [[1, false], [4, false]]) {
        for (const draw of ['tiles', 'strip']) {
          const m = await measure(card, draw, rate, webgl)
          rows.push({ card: card.name, draw, rate, ...m })
          meshes[card.name] = ribbonMs
          console.log(`${card.name}, ${draw}, CPU ×${rate}, ${m.backend}: ${m.tiles} tiles, ${m.triangles} triangles, ${m.calls[0]} to ${m.calls[1]} draw calls, made in ${m.drawnIn.toFixed(1)} ms, frame ${m.frame[0].toFixed(1)} / ${m.frame[1].toFixed(1)} ms, render ${m.cost[0].toFixed(1)} / ${m.cost[1].toFixed(1)} ms over ${m.frames} frames; back to back ${m.gpu.each.toFixed(2)} ms a frame`)
        }
      }
    }
    // WebGL 2, once, in a fresh browser so WebGPU is gone from the start.
    await page.close()
    page = await launch({ port: 9337, ...SCREEN })
    for (const card of [CARDS[2]]) {
      for (const draw of ['tiles', 'strip']) {
        const m = await measure(card, draw, 1, true)
        rows.push({ card: card.name, draw, rate: 1, ...m })
        console.log(`${card.name}, ${draw}, CPU ×1, ${m.backend}: ${m.triangles} triangles, ${m.calls[0]} to ${m.calls[1]} draw calls, frame ${m.frame[0].toFixed(1)} / ${m.frame[1].toFixed(1)} ms, render ${m.cost[0].toFixed(1)} / ${m.cost[1].toFixed(1)} ms; back to back ${m.gpu.each.toFixed(2)} ms a frame`)
      }
    }
    writeFileSync(join(OUT, '25-tiles-measures.json'), JSON.stringify({ rows, meshes }, null, 2))
  }

  // The sheet.
  const image = f => `<img src="${pathToFileURL(f.file)}">`
  const grid = (frames, columns = 2) => `<div class="pics" style="grid-template-columns: repeat(${columns}, 1fr)">${frames.map(f => `<figure>${image(f)}<figcaption>${f.caption}</figcaption></figure>`).join('')}</div>`
  const ms = n => (Number.isFinite(n) ? n.toFixed(1) : '–')
  const table = rows.length ? `<table><tr><th>Card</th><th>Draw</th><th>CPU</th><th>Backend</th><th>Tiles</th><th>Triangles</th><th>Draw calls</th><th>Made in (ms)</th><th>Frame, median / worst (ms)</th><th>Render, median / worst (ms)</th><th>GPU a frame at the start (ms)</th></tr>${rows.map(r => `<tr><td>${r.card}</td><td>${r.draw}</td><td>×${r.rate}</td><td>${r.backend === 'webgpu' ? 'WebGPU' : 'WebGL 2'}</td><td>${r.draw === 'tiles' ? r.tiles : '–'}</td><td>${r.triangles.toLocaleString('en')}</td><td>${r.calls[0]}${r.calls[1] !== r.calls[0] ? ` to ${r.calls[1]}` : ''}</td><td>${ms(r.drawnIn)}</td><td>${ms(r.frame[0])} / ${ms(r.frame[1])}</td><td>${ms(r.cost[0])} / ${ms(r.cost[1])}</td><td>${r.gpu.each.toFixed(2)}</td></tr>`).join('')}</table>` : '<p>Not measured this time.</p>'
  const sRow = pair.filter(p => p.row === 's')
  const ringRow = pair.filter(p => p.row === 'ring')
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; padding: 48px; background: #0a0a0a; color: #f5f5f5; font: 40px/1.3 -apple-system, system-ui, sans-serif; width: 1504px; }
    h1 { font-size: 64px; margin: 0 0 12px; } .lede { color: #a3a3a3; margin: 0 0 48px; }
    section { margin: 0 0 64px; } h2 { font-size: 56px; margin: 0 0 6px; } p { margin: 0 0 18px; color: #d4d4d4; }
    .pics { display: grid; gap: 12px; } figure { margin: 0; } .pics img { width: 100%; display: block; border: 1px solid #262626; }
    figcaption { color: #a3a3a3; font-size: 30px; margin-top: 4px; }
    table { border-collapse: collapse; font-size: 22px; width: 100%; } th, td { border-bottom: 1px solid #262626; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { color: #a3a3a3; font-weight: 500; }
  </style>
  <h1>Tiles instead of the strip</h1>
  <p class="lede">2026-12-04, for Bhargav’s review. Each cell is its own tile, bent onto the surface on the GPU, so tiles follow the bends, the lean and the twist. Left: tiles. Right: the strip.</p>
  <section><h2>Test S</h2><p>Riding the first bend, and from above.</p>${grid([sRow[0], sRow[2], sRow[1], sRow[3]])}</section>
  <section><h2>Möbius ring</h2><p>From above, a quarter round, and riding half a lap, where the strip stands on its edge.</p>${grid([ringRow[1], ringRow[4], ringRow[2], ringRow[5], ringRow[0], ringRow[3]])}</section>
  <section><h2>Effect: build in</h2><p>A trial. Tiles rise into place row by row from below, in about 1.5 s.</p>${grid(effects.build, 4)}</section>
  <section><h2>Effect: near lift</h2><p>A trial. Tiles within 25 m of the rider rise up to 0.8 m and settle as it passes. Ridden from 0 to 120 m.</p>${grid(effects.lift, 4)}</section>
  <section><h2>Effect: far fade</h2><p>A trial. Tiles fade into the black from 80 m to 220 m along the path from the rider. Below, the same frames with no effect.</p>${grid(effects.fade, 4)}${grid(none, 4)}</section>
  <section><h2>Close-up: a banked bend</h2><p>Left: the tiles touching (gap 0), where four rounded corners meet the black shows through. Right: ${GAP} m between tiles.</p>${grid(close)}</section>
  <section><h2>What it costs</h2><p>Headless Chromium on this Mac: indicative, not a real device. Each card ridden for ${SCROLL.seconds} s of scripted scrolling. Frame: time between frames, which the screen’s 60 Hz holds at 16.7 ms or more. Render: from asking for a frame to the GPU finishing it. Made in: making the drawing on the CPU in the browser; the strip’s mesh is made before that, in the card’s build, and takes another ${Object.entries(meshes).map(([card, ms]) => `${ms.toFixed(0)} ms (${card})`).join(', ')} in Node at full speed. Draw calls: as few as the view needs and as many as it saw. CPU ×4 stands in for a phone. GPU a frame: ${THROUGHPUT} frames drawn back to back at the start of the ride, where most of a winding path is in sight, timed until the GPU finished.</p>${table}</section>`
  const folder = mkdtempSync(join(tmpdir(), 'brgv-sheet-'))
  const sheet = join(folder, 'sheet.html')
  writeFileSync(sheet, html)
  await page.resize(1600, SCREEN.height)
  await page.goto(pathToFileURL(sheet).href)
  await until(`[...document.images].every(i => i.complete && i.naturalWidth > 0)`)
  const height = await page.run(`Math.ceil(document.documentElement.scrollHeight)`)
  await page.resize(1600, height)
  await wait(300)
  page.save(join(OUT, '25-tiles.png'), (await page.shot()).png)
  console.log(`sheet: ${join(OUT, '25-tiles.png')} (1600 × ${height})`)
  const errors = page.logs.filter(l => /^(error|exception)/.test(l))
  if (errors.length) console.log(`console errors: ${errors.join(' | ')}`)
} catch (why) {
  console.error(why)
  process.exitCode = 1
} finally {
  await page?.close()
  stopServer()
}
