// The same record always draws the same picture (W-008): draws one world of Dunes v1 under Sky v1 three times, twice
// on one page and once more after loading the page again, on WebGPU and on WebGL 2, and compares the pictures pixel
// by pixel. Also draws Dunes v1's blobs from above, and measures what the world costs to draw: its triangles, how
// long it took to build, and its frame time while the camera circles it.
//
// It needs a Vite dev server that can serve the workspace's files (the lab's will do), and the headless shell
// `checks/browser.mjs` drives:
//   pnpm --filter lab exec vite --host localhost --port 3280 --strictPort
//   node packages/world/test/same-picture.mjs [http://localhost:3280] [folder for the pictures]
// It is not one of the package's tests (`test/*.test.mjs`): those run in Node, without a GPU.
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, wait } from '../../../checks/browser.mjs'

const [base = 'http://localhost:3280', out = join(tmpdir(), 'brgv-same-picture')] = process.argv.slice(2)
const root = fileURLToPath(new URL('../../../', import.meta.url))
const at = path => `${base}/@fs${join(root, path)}`
mkdirSync(out, { recursive: true })

/** How long the camera circles the world while frames are counted, in milliseconds, and how many frames are drawn
 * back to back to time the GPU. */
const CIRCLE = 4000
const BACK_TO_BACK = 60

/** Clears the page, opens a stage on a canvas over all of it and draws the record on it. Returns what was drawn. */
const draw = (shown = null, seen = null) => `(async () => {
  const [{ openStage }, { colourOf }, { drawWorld }, { emptyRecord, placed }, { DUNES_V1, SKY_V1, LIBRARY }] = await Promise.all([
    import('${at('packages/loom/src/index.ts')}'),
    import('${at('packages/thread/src/colour.ts')}'),
    import('${at('packages/world/src/draw.ts')}'),
    import('${at('packages/world/src/index.ts')}'),
    import('${at('packages/motifs/src/index.ts')}'),
  ])
  window.__world?.dispose()
  window.__stage?.close()
  document.body.replaceChildren()
  document.body.style.cssText = 'margin:0;overflow:hidden;background:#000'
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'display:block;width:100vw;height:100vh'
  document.body.append(canvas)
  const stage = await openStage(canvas, { background: colourOf('world-ground') })
  const record = { ...emptyRecord('same-picture'), terrain: [placed(DUNES_V1), placed(SKY_V1)] }
  const drew = await drawWorld(stage, record, LIBRARY, { colourOf, ${shown ? `shown: ${JSON.stringify(shown)},` : ''} ${seen ? `seen: '${seen}'` : ''} })
  if (!drew.ok) throw new Error(drew.problems.join(' '))
  window.__stage = stage
  window.__world = drew.world
  // Two frames, so the picture on the canvas is the one drawn.
  stage.render()
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
  await new Promise(done => setTimeout(done, 300))
  return { backend: stage.backend, triangles: drew.world.triangles, buildMs: drew.world.buildMs }
})()`

/** Today's home dunes for comparison: loom's sand (the drawing the home's dunes use) with its element's numbers, on
 * the same page, seen as loom sees it first. */
const SAND = `(async () => {
  const [{ openStage, makeSand, sandView, SAND_VIEW, light }, { colourOf }, { SAND_FIELD }] = await Promise.all([
    import('${at('packages/loom/src/index.ts')}'),
    import('${at('packages/thread/src/colour.ts')}'),
    import('${at('packages/motifs/src/index.ts')}'),
  ])
  window.__world?.dispose()
  window.__stage?.close()
  document.body.replaceChildren()
  document.body.style.cssText = 'margin:0;overflow:hidden;background:#000'
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'display:block;width:100vw;height:100vh'
  document.body.append(canvas)
  const stage = await openStage(canvas, { background: colourOf('world-ground') })
  const began = performance.now()
  const sand = makeSand(stage, SAND_FIELD, colourOf)
  stage.scene.add(sand.object)
  const buildMs = performance.now() - began
  const view = sandView(SAND_FIELD, SAND_VIEW)
  stage.look(view.from, view.at)
  window.__stage = stage
  // The same circling as the world's: the camera's place is the sand's own view, turned.
  window.__world = {
    look: angle => { const v = sandView(SAND_FIELD, { turn: angle.turn, tilt: SAND_VIEW.tilt }); stage.look(v.from, v.at) },
    dispose: () => sand.dispose(),
  }
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
  return { backend: stage.backend, triangles: sand.triangles, buildMs }
})()`

/** Frames while the camera circles the world once, and the GPU's time a frame drawn back to back. */
const MEASURE = `(async () => {
  const stage = window.__stage, world = window.__world, renderer = stage.renderer
  const device = renderer.backend.device, gl = renderer.backend.gl
  const finish = () => (device ? device.queue.onSubmittedWorkDone() : gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)))
  const intervals = [], drawn = []
  const render = renderer.render.bind(renderer)
  renderer.render = (scene, camera) => {
    const made = render(scene, camera)
    drawn.push(renderer.info.render.triangles)
    return made
  }
  let last = 0
  const began = performance.now()
  await new Promise(done => {
    const tick = now => {
      if (last) intervals.push(now - last)
      last = now
      world.look({ turn: -2.2 + (2 * Math.PI * (now - began)) / ${CIRCLE}, tilt: 0.3, away: 1.5 })
      if (now - began < ${CIRCLE}) requestAnimationFrame(tick)
      else done()
    }
    requestAnimationFrame(tick)
  })
  renderer.render = render
  world.look({ turn: -2.2, tilt: 0.3, away: 1.5 })
  // The pipeline draws the scene once and its glow once more, so time the whole picture as loom draws it.
  await new Promise(done => setTimeout(done, 300))
  await finish()
  const from = performance.now()
  for (let i = 0; i < ${BACK_TO_BACK}; i++) stage.renderer.render(stage.scene, stage.camera)
  await finish()
  const sorted = [...intervals].sort((a, b) => a - b)
  return { frames: intervals.length, median: sorted[sorted.length >> 1], worst: sorted.at(-1), gpu: (performance.now() - from) / ${BACK_TO_BACK}, drawn: Math.max(...drawn) }
})()`

/** How many pixels differ between two pictures, and by how much the most different one does. */
function compare(a, b) {
  if (a.width !== b.width || a.height !== b.height) return { differ: Infinity, most: Infinity }
  let [differ, most, where] = [0, 0, null]
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      const [p, q] = [a.at(x, y), b.at(x, y)]
      const d = Math.max(...p.map((v, k) => Math.abs(v - q[k])))
      if (d) {
        differ++
        where ??= { x, y }
      }
      most = Math.max(most, d)
    }
  }
  return { differ, most, where }
}

let failed = false
for (const backend of ['webgpu', 'webgl']) {
  const page = await launch({ port: backend === 'webgpu' ? 9341 : 9342 })
  try {
    if (backend === 'webgl') await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'delete Navigator.prototype.gpu' })
    await page.goto(base)
    const first = await page.run(draw())
    const a = await page.shot()
    await page.run(draw())
    const b = await page.shot()
    await page.goto(base)
    await page.run(draw())
    const c = await page.shot()
    page.save(join(out, `dunes-under-sky-${first.backend}.png`), a.png)
    const [ab, ac] = [compare(a, b), compare(a, c)]
    const same = ab.differ === 0 && ac.differ === 0
    if (!same) {
      failed = true
      page.save(join(out, `dunes-under-sky-${first.backend}-again.png`), c.png)
    }
    console.log(`${first.backend}: drawn three times, ${same ? 'the same picture each time' : `NOT the same: ${ab.differ} pixels differ on the same page (by up to ${ab.most}${ab.where ? `, first at ${ab.where.x}, ${ab.where.y}` : ''}), ${ac.differ} after loading again (by up to ${ac.most}${ac.where ? `, first at ${ac.where.x}, ${ac.where.y}` : ''})`} (${a.width} × ${a.height})`)
    if (backend === 'webgpu' && first.backend !== 'webgpu') console.log('  WebGPU did not open here, so both runs drew on WebGL 2.')
    if (backend === 'webgl' && first.backend !== 'webgl') { failed = true; console.log('  WebGL 2 was asked for, and it did not draw on it.') }

    const cost = await page.run(MEASURE)
    console.log(`  ${first.triangles.toLocaleString('en')} triangles (the renderer drew ${cost.drawn.toLocaleString('en')} a frame, glow included), built in ${first.buildMs.toFixed(1)} ms; circling: ${cost.frames} frames, ${cost.median.toFixed(1)} ms a frame (worst ${cost.worst.toFixed(1)}); back to back: ${cost.gpu.toFixed(2)} ms a frame`)

    const sand = await page.run(SAND)
    const sandCost = await page.run(MEASURE)
    console.log(`  today's home dunes (loom's sand, its element's numbers): ${sand.triangles.toLocaleString('en')} triangles (the renderer drew ${sandCost.drawn.toLocaleString('en')} a frame), built in ${sand.buildMs.toFixed(1)} ms; circling: ${sandCost.median.toFixed(1)} ms a frame (worst ${sandCost.worst.toFixed(1)}); back to back: ${sandCost.gpu.toFixed(2)} ms a frame`)

    for (const [stage, seen] of [['blobs', null], ['crests', null], ['dunes', 'above']]) {
      const one = await page.run(draw(stage === 'dunes' ? null : { at: 0, stage }, seen))
      page.save(join(out, `dunes-${stage}-${one.backend}.png`), (await page.shot()).png)
    }
    // three.js says once a page that WebGPU is missing when WebGL 2 is forced: that is expected, and not shown.
    const said = page.logs.filter(line => !line.includes('WebGPU is not available'))
    if (said.length) console.log(`  the page said:\n    ${said.join('\n    ')}`)
  } finally {
    await page.close()
  }
}
console.log(`Pictures in ${out}`)
await wait(0)
process.exit(failed ? 1 : 0)
