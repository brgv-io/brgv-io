// swatch in a real browser: the tile shows by its edge and redraws when a control moves, `?3d=off` shows the
// fallback message, thread's wheel menu works over the left edge, every item page loads without console errors,
// every component page shows its demo clear of the navigation's bar, the test S card's ribbon is drawn and rebuilt,
// scrolling rides the camera along it, every example card is drawn or refused by the world's rules, every rule's page
// shows its numbers, cards are drawn as tiles (or, by the draw control, as a strip) and each tile effect plays and
// settles, the home page types brgv on its loading screen, opens on the logo in space, the terrain from above and a fall to the first station, then rides between its package cards, which open their packages, and builds its ring in without the opening when it is come back to, the ring platform is drawn as bent tiles, a sphere card is drawn as tiles and rolls any way without end as it is pushed, and nothing scrolls sideways at phone width.
// Serves the existing production build of swatch on port 3199 for the duration of the check.
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { MODIFIERS, launch, wait } from './browser.mjs'

const PORT = 3199
const BASE = `http://localhost:${PORT}`
const SWATCH = fileURLToPath(new URL('../apps/swatch/', import.meta.url))
const picture = name => fileURLToPath(new URL(name, import.meta.url))
const TILE = `${BASE}/motifs/tile`
const RIBBON = `${BASE}/cards/runs/test-s`
const COLOUR = `${BASE}/thread/colour/blue`
const MESSAGE = '3D can’t run in this browser.'
const PHONE = { width: 375, height: 812 }
// Wide enough for the closed menu to keep the level of the item on screen (90rem and up); a laptop is narrower.
const WIDE = { width: 1536, height: 900 }
const LAPTOP = { width: 1280, height: 800 }
// The tile's edge is the brightest of its outermost EDGE_BAND pixels, and must be EDGE_LIFT levels (of 255) brighter than its top.
const EDGE_BAND = 24
const EDGE_LIFT = 8
// A control has changed the picture when more than this share of the canvas's pixels differ.
const CHANGED = 0.01

const answers = async () => { try { return (await fetch(BASE, { signal: AbortSignal.timeout(2000) })).ok } catch { return false } }
if (await answers()) {
  console.error(`Something already answers at ${BASE}; stop it and run again.`)
  process.exit(1)
}
const server = spawn('pnpm', ['exec', 'next', 'start', '--hostname', 'localhost', '--port', String(PORT)], { cwd: SWATCH, stdio: 'ignore', detached: true })
const stopServer = () => { try { process.kill(-server.pid) } catch {} }

const results = []
const check = (ok, what) => { results.push({ ok, what }); console.log(`${ok ? 'ok    ' : 'FAILED'}  ${what}`) }
const until = async (expression, tries = 40) => {
  for (let i = 0; i < tries; i++) { if (await page.run(expression)) return true; await wait(250) }
  return false
}
const brightness = c => Math.max(...c)
const drawn = s => Array.from({ length: s.width }, (_, x) => s.at(x, s.height >> 1)).some(c => c.some(v => v > 0))
/** The share of a picture that is drawn: not the pure black ground. */
const litShare = shot => {
  let n = 0
  for (let y = 0; y < shot.height; y++) for (let x = 0; x < shot.width; x++) if (shot.at(x, y).some(v => v > 8)) n++
  return n / (shot.width * shot.height)
}
const differing = (a, b) => {
  let n = 0
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) if (a.at(x, y).some((v, k) => Math.abs(v - b.at(x, y)[k]) > 8)) n++
  return n / (a.width * a.height)
}
// An item is drawn in a rounded frame, which shows the page at its corners: a square this many pixels a side is left
// out there when a picture is measured.
const FRAME_CORNER = 40
/** How much of a picture is drawn: whether what is drawn keeps inside its edges, and the share of it across and down. */
const extent = (shot, corner = 0) => {
  let [west, east, north, south] = [shot.width, -1, shot.height, -1]
  for (let y = 0; y < shot.height; y++) for (let x = 0; x < shot.width; x++) {
    if (Math.min(x, shot.width - 1 - x) < corner && Math.min(y, shot.height - 1 - y) < corner) continue
    if (shot.at(x, y).some(v => v > 2)) [west, east, north, south] = [Math.min(west, x), Math.max(east, x), Math.min(north, y), Math.max(south, y)]
  }
  return { inside: west > 1 && north > 1 && east < shot.width - 2 && south < shot.height - 2, across: (east - west + 1) / shot.width, down: (south - north + 1) / shot.height }
}
/** The canvas area, once the tile is drawn in it. */
const canvasShot = async () => {
  const clip = await page.run(`(r => ({ x: r.x, y: r.y, width: r.width, height: r.height }))(document.querySelector('[role=img]').getBoundingClientRect())`)
  let shot = await page.shot(clip)
  for (let i = 0; i < 40 && !drawn(shot); i++) { await wait(250); shot = await page.shot(clip) }
  await wait(300)
  return page.shot(clip)
}
const errorsSince = from => page.logs.slice(from).filter(l => /^(error|exception)/.test(l))
// The navigation: its bar of packages and the entries of its levels. Closed, it keeps the level of the item on screen.
const NAV = `document.querySelector('nav[aria-label=Packages]')`
const BAR = `document.querySelector('nav[aria-label=Packages] > [data-bar]')`
const closed = `!document.querySelector('nav[aria-label=Packages][data-open]')`
// The packages on the bar, in its order: as swatch's packages.ts lists them, the one place that says which. The check
// can't import that file (it brings React renderers), so it reads it as text: each `import * as x from '@brgv/y…'` says
// which package x is, and the PACKAGES array gives their order. Read any other way, there is no list: the check says so.
const PACKAGES_FILE = 'apps/swatch/packages.ts'
function packagesOf(text) {
  const named = new Map([...text.matchAll(/^import \* as ([A-Za-z_$][\w$]*) from '(@brgv\/[a-z0-9-]+)(?:\/[^']*)?'/gm)].map(([, as, name]) => [as, name]))
  const array = text.match(/^export const PACKAGES\b[^=]*=\s*\[([^\]]*)\]/m)
  if (!array) return { problem: `${PACKAGES_FILE} has no \`export const PACKAGES = [ … ]\` to read the packages from.` }
  const order = array[1].split(',').map(as => as.trim()).filter(Boolean)
  const unknown = order.filter(as => !named.has(as))
  if (!order.length) return { problem: `${PACKAGES_FILE}'s PACKAGES lists no packages.` }
  if (unknown.length) return { problem: `${PACKAGES_FILE}'s PACKAGES has ${unknown.join(', ')}, which no \`import * as … from '@brgv/…'\` names, so the check can't tell which package it is.` }
  return { packages: order.map(as => named.get(as)) }
}
const { packages: PACKAGES = [], problem: PACKAGES_UNREAD } = packagesOf(readFileSync(new URL(`../${PACKAGES_FILE}`, import.meta.url), 'utf8'))
const barHidden = `!!document.querySelector('nav[aria-label=Packages] > [data-bare]')`
// The closed menu's button: it opens every level down to the item on screen. The open menu has none.
const MENU = `document.querySelector('nav[aria-label=Packages] button[aria-label=Menu]')`
/** Whether the closed menu's button stands in the middle row at the left edge, with no level kept. */
const menuAlone = `(([m, n]) => m.left < 60 && Math.abs(m.y + m.height / 2 - (n.y + n.height / 2)) <= 1)([${MENU}.getBoundingClientRect(), ${NAV}.getBoundingClientRect()])`
/** Whether the menu button stands in the row of `element`, just left of it. */
const besideMenu = element => `(([m, e]) => Math.abs(m.y + m.height / 2 - (e.y + e.height / 2)) <= 1 && m.right <= e.left && e.left - m.right < 48)([${MENU}.getBoundingClientRect(), ${element}.getBoundingClientRect()])`
/** Whether the words of the kept level's entries next to the middle one begin where the menu button does. */
const linedUp = `(m => [document.querySelector('nav [data-beside] li[data-rest]')].flatMap(rest => [rest.previousElementSibling, rest.nextElementSibling]).filter(li => li?.querySelector('.turn')).every(li => { const words = document.createRange(); words.selectNodeContents(li.querySelector('.turn')); return Math.abs(words.getBoundingClientRect().left - m.left) <= 2 }))(${MENU}.getBoundingClientRect())`
/** The least room, in px, between the lens of the kept level and the words of the entries above and below it. */
const restRoom = `(lens => Math.min(...[document.querySelector('nav [data-beside] li[data-rest]')].flatMap(rest => [rest.previousElementSibling, rest.nextElementSibling]).filter(li => li?.querySelector('.turn')).map(li => { const words = document.createRange(); words.selectNodeContents(li.querySelector('.turn')); const w = words.getBoundingClientRect(); return w.top >= lens.bottom ? w.top - lens.bottom : lens.top - w.bottom })))(document.querySelector('nav [data-beside] > .lens').getBoundingClientRect())`
const BLUE = 'rgb(61, 112, 255)'
const packageButton = name => `document.querySelector('nav ul[aria-label=Packages] button[aria-label=${JSON.stringify(name)}]')`
const entry = name => `[...document.querySelectorAll('nav[aria-label=Packages] div ul[aria-label] li > *')].find(e => e.textContent === ${JSON.stringify(name)})`
const click = element => page.run(`${element}.click()`)
const moveTo = async element => {
  const [x, y] = await page.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${element}.getBoundingClientRect())`)
  await page.move(x - 2, y)
  await page.move(x, y)
}
/** Presses an element with the real mouse, at its middle. */
// A layer of the navigation arriving slides in trailing echoes; a press waits until it has come to rest.
const settled = () => until(`!document.querySelector('[data-echo]') && !document.querySelector('nav')?.getAnimations({ subtree: true }).some(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition) && a.playState === 'running')`, 12)
const press = async element => (await settled(), page.click(...(await page.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${element}.getBoundingClientRect())`))))
const sideways = () => page.run(`document.documentElement.scrollWidth > window.innerWidth || (m => m.scrollWidth > m.clientWidth)(document.querySelector('main').closest('[data-slot=scroll-area-viewport]'))`)
const typeInto = (input, words) => page.run(`(box => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(box, ${JSON.stringify(words)})
  box.dispatchEvent(new Event('input', { bubbles: true }))
})(document.querySelector(${JSON.stringify(input)}))`)

let page
try {
  let up = false
  for (let i = 0; i < 80 && !up; i++) { up = await answers(); if (!up) await wait(250) }
  if (!up) throw new Error(`swatch did not start at ${BASE}. Has \`pnpm build\` run?`)
  page = await launch({ port: 9300 + Math.floor(Math.random() * 600), ...WIDE })

  // The tile: walking in from each side of the canvas area, the pure black ground meets the tile's edge, which is
  // brighter than the tile's top.
  await page.goto(TILE)
  check(await until(`!!document.querySelector('[role=img] canvas')`, 80), '/motifs/tile makes a canvas')
  const shot = await canvasShot()
  page.save(picture('tile-desktop.png'), (await page.shot()).png)
  const corners = [[2, 2], [shot.width - 3, 2], [2, shot.height - 3], [shot.width - 3, shot.height - 3]].map(([x, y]) => shot.at(x, y))
  check(corners.every(c => c.every(v => v === 0)), 'the corners of the canvas area are pure black')
  const [mx, my] = [shot.width >> 1, shot.height >> 1]
  const top = shot.at(mx, my)
  console.log(`        the tile's top shows rgb ${top.join(', ')}`)
  const edgeFrom = (x, y, dx, dy) => {
    while (brightness(shot.at(x, y)) === 0 && (x !== mx || y !== my)) { x += dx; y += dy }
    const band = []
    for (; band.length < EDGE_BAND && (x !== mx || y !== my); x += dx, y += dy) band.push(brightness(shot.at(x, y)))
    return band.length ? Math.max(...band) : 0
  }
  for (const [side, x, y, dx, dy] of [['left', 0, my, 1, 0], ['right', shot.width - 1, my, -1, 0], ['top', mx, 0, 0, 1], ['bottom', mx, shot.height - 1, 0, -1]]) {
    const edge = edgeFrom(x, y, dx, dy)
    check(edge >= brightness(top) + EDGE_LIFT, `the tile's edge shows on the ${side}: ${edge} against the top's ${brightness(top)} and the ground's 0`)
  }
  console.log(`        drawn with ${await page.run(`document.querySelector('[role=img]').dataset.backend ?? 'nothing'`)}`)

  // A control: corner radius to its largest makes the tile round, on the same canvas; Reset brings it back.
  const canvasBefore = await page.run(`(window.firstCanvas = document.querySelector('[role=img] canvas'), true)`)
  await page.run(`document.querySelector('[role=slider][aria-label^="Corner radius"]').focus()`)
  await page.press('End')
  check(await until(`document.querySelector('[role=img]').getAttribute('aria-label').includes('corner radius 5 m')`), 'moving the corner radius slider changes the tile')
  const round = await canvasShot()
  const changed = differing(shot, round)
  check(changed > CHANGED, `the picture changes: ${(changed * 100).toFixed(1)}% of the canvas's pixels differ`)
  check(canvasBefore && await page.run(`document.querySelector('[role=img] canvas') === window.firstCanvas`), 'the tile is redrawn on the same stage')
  await page.run(`[...document.querySelectorAll('button')].find(b => b.textContent === 'Reset').click()`)
  check(await until(`document.querySelector('[role=img]').getAttribute('aria-label').includes('corner radius 1 m')`), 'Reset brings the defaults back')
  const reset = await canvasShot()
  check(differing(shot, reset) < CHANGED / 10, 'after Reset the picture is as it was')

  await page.goto(`${TILE}?3d=off`)
  check(await until(`document.body.innerText.includes(${JSON.stringify(MESSAGE)})`), `?3d=off says "${MESSAGE}"`)
  check(!(await page.run(`!!document.querySelector('canvas')`)), '?3d=off makes no canvas')

  await page.goto(COLOUR)
  await until(`!!document.querySelector('main dl')`)
  page.save(picture('colour-blue.png'), (await page.shot()).png)

  // The wheel: a bar of packages; pressing one opens its levels, the first beginning with the package's card. Every
  // wheel rests with one entry in its middle and the next wheel shows what is inside that entry. Turning a wheel glides
  // it. Away from the navigation the levels close.
  const fromWheel = page.logs.length
  await page.goto(TILE)
  await until(`!!document.querySelector('[role=img]')?.dataset.backend`)
  if (PACKAGES_UNREAD) check(false, PACKAGES_UNREAD)
  else check(await page.run(`[...document.querySelectorAll('nav ul[aria-label=Packages] button')].map(b => b.getAttribute('aria-label')).join() === ${JSON.stringify(PACKAGES.join())} && ${closed} && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 2 && document.querySelector('nav a[aria-current=page]')?.pathname === '/motifs/tile'`), `the navigation starts as a bar of the ${PACKAGES.length} packages, and beside it only the level of the item on screen`)
  const icons = `[...document.querySelectorAll('nav ul[aria-label=Packages] button')].every(b => b.querySelector('svg:not([data-missing])'))`
  check(await until(icons), 'every package draws the icon it names')
  const wheelOf = name => `document.querySelector(${JSON.stringify(`nav ul[aria-label=${JSON.stringify(name)}]`)})`
  const restsOn = name => `${wheelOf(name)}?.querySelector('[data-rest]')?.dataset.id`
  const curveWidth = `Math.round(document.querySelector('nav .glass').getBoundingClientRect().width)`
  const widths = async () => { const seen = []; for (let i = 0; i < 12; i++) { seen.push(await page.run(curveWidth)); await wait(40) } return seen }
  await wait(600)
  const closedCurve = await page.run(curveWidth)
  check(closedCurve <= (await page.run(`${NAV}.getBoundingClientRect().width`)) + 1, `closed, the curve lies only behind the bar and the level it keeps: ${closedCurve} px wide`)
  check(await page.run(`${barHidden} && ${BAR}.inert && ${BAR}.getBoundingClientRect().width === 0`), 'closed with an item on screen, the bar hides and only that item\'s level shows')
  check(await until(besideMenu(`document.querySelector('nav a[aria-current=page]')`)), 'the menu button stands in the level\'s middle row, the item on screen moved aside to stand just right of it')
  check(await page.run(linedUp), 'the words of the entries above and below line up under the menu button')
  const room = Math.round(await page.run(restRoom))
  check(room >= 18, `the entry in focus stands apart: ${room} px between its lens and the words above and below`)
  check(await page.run(`(s => s.borderTopColor === '${BLUE}' && s.borderTopWidth === '1px' && parseFloat(s.borderRadius) >= 20)(getComputedStyle(${MENU}))`), 'the menu button is outlined round with the lens\'s line')
  await moveTo(`${NAV}.lastElementChild`)
  await wait(600)
  check(await page.run(`${closed} && ${barHidden} && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 2 && ${MENU}.getAttribute('aria-expanded') === 'false'`), 'pointing at that level opens nothing and moves nothing: the bar stays hidden')
  await settled()
  await page.click(...(await page.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${MENU}.getBoundingClientRect())`)))
  const opening = await widths()
  check(await until(`!${closed} && ${restsOn('Packages')} === 'motifs' && ${restsOn('@brgv/motifs')} === 'element' && ${restsOn('element')} === 'tile'`), 'pressing the menu button opens every level down to the item on screen')
  check(await until(`!${MENU} && !${barHidden} && ${BAR}.getBoundingClientRect().width > 0`), 'open, the menu button is gone and the bar stands in its place')
  check(opening.some(w => w > closedCurve + 20 && w < opening.at(-1) - 20) && opening.at(-1) > closedCurve * 2, `the curve behind the navigation swells as it opens: ${closedCurve}, then ${opening.join(', ')} px wide`)
  // The bar is a wheel: three steps from where it rests, a package is a sliver at its edge, too thin to press. A
  // person reaches thread as one would: pressing the package beside it first turns the bar so thread is in reach.
  await press(packageButton('@brgv/logo'))
  await until(`${restsOn('Packages')} === 'logo'`)
  await press(packageButton('@brgv/thread'))
  check(await until(`['colour', 'type', 'motion', 'component'].every(name => [...document.querySelectorAll('nav button')].some(b => b.textContent === name))`), 'pressing a package opens its first level')
  const grounds = `[...document.querySelectorAll('nav[aria-label=Packages], nav[aria-label=Packages] div, nav[aria-label=Packages] ul')].every(e => getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)')`
  const rings = `[...document.querySelectorAll('nav .glass > span')].map(ring => getComputedStyle(ring)).map(ring => ring.maskImage.includes('radial-gradient') ? parseFloat(ring.backdropFilter.match(/blur\\(([\\d.]+)px\\)/)?.[1]) : NaN)`
  const blurs = await page.run(rings)
  check(await page.run(grounds) && blurs.length > 1 && blurs.every((blur, i) => blur > (blurs[i - 1] ?? 0)), `the open navigation has no ground of its own: the page behind it is blurred within a curve, in rings that grow stronger towards it (${blurs.join(', ')} px)`)
  const card = `${wheelOf('@brgv/thread')}.firstElementChild`
  check(await page.run(`${card}.dataset.id === '#card' && ${card}.innerText.includes('@brgv/thread') && ${card}.innerText.includes('the components built on them')`), 'the level begins with the package\'s card: its name and what it is')
  check(await until(`${restsOn('@brgv/thread')} === '#card' && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 2`), 'a package other than the one on screen opens resting on its card, with no further level')
  const rowHeight = `${entry('type')}.parentElement.offsetHeight`
  const cardBox = `${card}.querySelector('.card')`
  check(await until(`${cardBox}.offsetHeight > 2 * ${rowHeight} && ${entry('colour')}.getBoundingClientRect().top >= ${cardBox}.getBoundingClientRect().bottom - 8`), 'in the lens the card is open and says what the package is, with the entries after it moved clear')
  const centred = `[...document.querySelectorAll('nav[aria-label=Packages] ul')].every(wheel => {
    const rests = wheel.querySelectorAll(':scope > [data-rest]')
    const [w, e] = [wheel.getBoundingClientRect(), rests[0]?.getBoundingClientRect()]
    return rests.length === 1 && !wheel.hasAttribute('data-gliding') && Math.abs(e.y + e.height / 2 - w.y - w.height / 2) <= 1
  })`
  await press(entry('colour'))
  check(await until(`document.querySelector('nav [data-echo]:has(+ .lens)')?.childElementCount === 3`, 8), 'a level opening trails three echoes of its lens')
  check(await until(`${restsOn('@brgv/thread')} === 'colour' && !!${wheelOf('colour')} && ${centred}`), 'pressing an entry away from the middle brings it there, and the next wheel shows what is inside it')
  check(await until(`location.pathname === '/motifs/tile' && document.querySelector('nav [data-current] > ul')?.getAttribute('aria-label') === 'colour' && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 3`), 'pressing an entry that holds more opens only its own level, which becomes the current layer, and goes nowhere')
  await press(entry('Interface'))
  await until(`!!document.querySelector('nav a[href="/thread/colour/background"]')`)
  await press(`document.querySelector('nav a[href="/thread/colour/background"]')`)
  check(await until(`location.pathname === '/thread/colour/background' && ${closed} && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 2 && ${restsOn('Interface')} === 'colour/background'`), 'levels open one at a time down to an item, and pressing the item goes to it and closes the menu to that item\'s level')
  await press(MENU)
  check(await until(`!${closed} && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 4 && ${restsOn('@brgv/thread')} === 'colour'`), 'the menu button opens it again, every level down to that item')
  check(await until(`${cardBox}.offsetHeight === ${rowHeight} && ${centred}`), 'out of the lens the card closes to its name, a pill like the other entries, and the wheel stays in place')
  check(await page.run(`[${entry('type')}, ${packageButton('@brgv/motifs')}].every(e => getComputedStyle(e).cursor === 'pointer')`), 'entries and packages show the hand cursor')
  // The levels the menu button opened arrive sliding in; the wheel is measured once they have come to rest.
  await settled()
  const [wx, wy] = await page.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${wheelOf('@brgv/thread')}.getBoundingClientRect())`)
  const row = await page.run(`${entry('colour')}.parentElement.offsetHeight`)
  const from = await page.run(`${wheelOf('@brgv/thread')}.scrollTop`)
  await page.move(wx, wy)
  await page.wheel(wx, wy, 0, row)
  const along = []
  for (let i = 0; i < 10; i++) { along.push(Math.round(await page.run(`${wheelOf('@brgv/thread')}.scrollTop`) - from)); await wait(20) }
  const between = along.filter(px => px > 1 && px < row - 1)
  check(between.length > 1 && along.every((px, i) => i === 0 || px >= along[i - 1]), `turning a wheel glides it: after one row's turn it passes ${along.join(', ')} px of ${row}`)
  check(await until(`${restsOn('@brgv/thread')} === 'type' && !${wheelOf('colour')} && !!${wheelOf('type')} && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 3`), 'turning a wheel to another entry puts that entry\'s level in place of the levels after it')
  const lens = `(s => parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle === 'solid' && s.borderTopColor === 'rgb(61, 112, 255)' && s.backgroundColor === 'rgba(0, 0, 0, 0)')(getComputedStyle(${wheelOf('@brgv/thread')}.previousElementSibling))`
  check(await page.run(lens), 'focus is a blue outline in the middle of the wheel, with no fill')
  check(await until(centred), 'every wheel comes to rest with one entry in its middle')
  const [bx, by] = await page.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${wheelOf('Packages')}.getBoundingClientRect())`)
  await page.move(bx, by)
  await page.wheel(bx, by, 0, await page.run(`${packageButton('@brgv/thread')}.parentElement.offsetHeight`))
  // The second package on the bar; when packages.ts could not be read (said above), the one the bar has there.
  const next = PACKAGES[1] ?? await page.run(`document.querySelectorAll('nav ul[aria-label=Packages] button')[1]?.getAttribute('aria-label')`)
  check(await until(`${restsOn('Packages')} === '${next.replace('@brgv/', '')}' && ${restsOn(next)} === '#card'`), 'turning the bar to another package opens that package on its card')
  // Left alone, the menu moves on by itself two seconds after the last thing done in it.
  const leftAlone = Date.now()
  const movedOn = await until(`${restsOn(next)} !== '#card' && !!${wheelOf(next)}?.parentElement.parentElement.nextElementSibling?.querySelector('ul[aria-label]')`, 20)
  const after = ((Date.now() - leftAlone) / 1000).toFixed(1)
  check(movedOn && after >= 1.5, `left alone, a wheel resting on its card turns to its first entry and opens that entry's level, ${after} s later`)
  await page.move(1400, 450)
  await wait(600)
  check(await page.run(`!${closed}`), 'the open menu stays open when the cursor leaves it')
  await page.click(1400, 450)
  check(await until(`${closed} && !${entry('type')} && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 2 && ${restsOn('Interface')} === 'colour/background'`), 'pressing the page beside it closes the levels to the one of the item on screen')
  const closing = await widths()
  check(closing.some(w => w > closedCurve + 20 && w < closing[0]) && (await until(`Math.abs(${curveWidth} - ${NAV}.getBoundingClientRect().width) <= 1`)), `and the curve draws back as they close: ${closing.join(', ')} px wide`)

  // From anywhere on the screen: scrolling with the command key held turns the current layer, with shift as well it
  // moves between layers, Enter goes to the item the wheels rest on, and the command key with F searches.
  const { command, shift } = MODIFIERS
  const currentWheel = `document.querySelector('nav [data-current] > ul')?.getAttribute('aria-label')`
  await page.goto(COLOUR)
  await until(`!!document.querySelector('main dl')`)
  check(await page.run(`document.querySelector('main').getBoundingClientRect().left === 0 && ${NAV}.getBoundingClientRect().left === 0`), 'the navigation is a layer over the page, which keeps the whole width')
  await page.move(700, 450)
  await page.wheel(700, 450, 0, 40, command)
  check(await until(`${currentWheel} === 'Brand' && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 4 && ${centred}`), 'scrolling over the page with the command key held opens every level down to the item on screen, its level the current layer')
  await wait(250)
  await page.wheel(700, 450, 0, -40, command | shift)
  check(await until(`${currentWheel} === 'colour' && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 4`), 'with shift as well it moves to the layer before, keeping the levels after it open')
  await wait(250)
  await page.wheel(700, 450, 0, 40, command | shift)
  check(await until(`${currentWheel} === 'Brand' && ${centred}`), 'and back to the next layer')
  await page.wheel(700, 450, 0, 40, command)
  check(await until(`${restsOn('Brand')} === 'colour/red'`), 'and scrolling turns that layer')
  await page.press('Meta')
  check(await until(`location.pathname === '/thread/colour/red' && ${closed}`), 'letting go of the command key goes to the item the wheels rest on and closes the levels')
  await page.wheel(700, 450, 0, 40, command)
  await until(`${currentWheel} === 'Brand' && ${centred}`)
  await wait(250)
  await page.wheel(700, 450, 0, -40, command | shift)
  await until(`${currentWheel} === 'colour'`)
  await page.wheel(700, 450, 0, 40, command)
  check(await until(`${restsOn('colour')} === '3D world' && !${wheelOf('Brand')} && ${centred}`), 'where the command key and scroll now turn that layer, closing the levels after it')
  await wait(250)
  await page.wheel(700, 450, 0, 40, command | shift)
  await until(`${currentWheel} === '3D world' && ${centred}`)
  const resting = await page.run(`${wheelOf('3D world')}.querySelector('[data-rest] a').pathname`)
  await page.press('Enter')
  check(await until(`location.pathname === ${JSON.stringify(resting)} && ${closed}`), `Enter goes to the item the wheels rest on, ${resting}, and closes the levels`)
  await page.press('f', command)
  check(await until(`!!document.querySelector('[role=dialog] input')`), 'the command key with F opens the search')
  await typeInto('[role=dialog] input', 'violet')
  check(await until(`document.querySelector('[cmdk-item][data-selected=true]')?.textContent.startsWith('violet')`), 'typing finds items by name')
  await page.press('Enter')
  check(await until(`location.pathname === '/thread/colour/violet' && !document.querySelector('[role=dialog]')`), 'choosing a found item goes to it')
  await page.goto(TILE)
  await until(`!!document.querySelector('[role=img]')?.dataset.backend`)

  // Moving between items inside the app unmounts the page, which full page loads never do. Pressing an entry that
  // holds more opens its level; pressing an item goes to it.
  await press(MENU)
  await until(`!${closed}`)
  await click(packageButton('@brgv/thread'))
  await until(`!!${entry('colour')}`)
  await click(entry('colour'))
  check(await until(`location.pathname === '/motifs/tile' && ${currentWheel} === 'colour'`), 'pressing an entry that holds more opens its level, and the page stays')
  await click(entry('Brand'))
  check(await until(`location.pathname === '/motifs/tile' && ${currentWheel} === 'Brand' && !!document.querySelector('nav a[href="/thread/colour/red"]')`), 'pressing an entry in that level opens the next')
  await page.move(...(await page.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${wheelOf('Brand')}.getBoundingClientRect())`)))
  await press(`document.querySelector('nav a[href="/thread/colour/red"]')`)
  const reached = await until(`location.pathname === '/thread/colour/red' && ${restsOn('Brand')} === 'colour/red'`)
  check(reached, 'pressing an item away from the middle goes to it at the first press, and brings it to the middle')
  check(await until(`${closed} && ${barHidden} && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 2 && ${restsOn('Brand')} === 'colour/red'`), 'pressing an item closes the menu: only its button and the level of the item on screen stay, resting on it')
  // Closed, scrolling over the menu button turns the level it stands in: the next entry comes beside the button, and
  // the menu stays closed. Turned back, red is beside it again.
  await settled()
  const [ox, oy] = await page.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${MENU}.getBoundingClientRect())`)
  await page.move(ox, oy)
  await page.wheel(ox, oy, 0, 40)
  const turnedOn = await until(`${restsOn('Brand')} === 'colour/green' && !${wheelOf('Brand')}.hasAttribute('data-gliding')`)
  await wait(400)
  check(turnedOn && (await page.run(`${closed} && location.pathname === '/thread/colour/red' && ${besideMenu(`${wheelOf('Brand')}.querySelector('[data-rest] > .turn')`)}`)), 'closed, scrolling over the menu button turns its level: the next entry comes beside the button, and the menu stays closed')
  await page.wheel(ox, oy, 0, -40)
  await until(`${restsOn('Brand')} === 'colour/red'`)
  await wait(400)
  // The menu button opens every level down to red, the item on screen.
  await press(MENU)
  await until(`!${closed} && !!${wheelOf('Brand')}`)
  const marked = await until(`document.querySelector('nav a[aria-current=page]')?.pathname === '/thread/colour/red'`)
  const fillOf = el => `getComputedStyle(${el}, '::before').backgroundColor`
  const colourOf = el => `getComputedStyle(${el}).color`
  const fills = `[${fillOf(`document.querySelector('nav a[aria-current=page]')`)}, ${fillOf(packageButton('@brgv/thread'))}, ${colourOf(packageButton('@brgv/thread'))}, ${colourOf(packageButton('@brgv/motifs'))}]`
  check(await until(`(([item, pkgFill, pkg, other]) => item === '${BLUE}' && pkgFill !== '${BLUE}' && pkg === '${BLUE}' && other !== '${BLUE}')(${fills})`), `blue marks what is selected: the item on screen filled, the way to it in blue on the bar and in the wheels: ${(await page.run(fills)).join(' | ')}`)
  const turning = `getComputedStyle(document.querySelector('nav[aria-label=Packages] .turn')).animationName`
  check(await page.run(turning) === 'turn', 'the wheel turns in depth')
  check(await page.run(`!document.querySelector('button[aria-label="Navigation settings"]') && ${NAV}.getBoundingClientRect().left === 0`), 'the menu is always the wheel, on the left, with no settings')
  // The cursor still rests on the menu. What lies under it changes as the levels close, and again as the page does.
  await page.press('Escape')
  await wait(400)
  check(await page.run(closed), 'Escape closes the levels, and they stay closed while the cursor rests on the menu')
  // With the keyboard: Enter on the menu button opens the menu, focus on the item on screen; Escape closes it, focus
  // back on the button.
  await page.run(`${MENU}.focus()`)
  for (const type of ['keyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined })
  check(await until(`!${closed} && document.activeElement?.matches('nav a[aria-current=page]')`), 'Enter on the menu button opens the menu, focus on the item on screen')
  await page.press('Escape')
  check(await until(`${closed} && document.activeElement === ${MENU}`), 'Escape closes it, focus back on the menu button')
  // The wheel went straight from the tile to red, so one step back is the tile.
  await page.run(`history.go(-1)`)
  const returned = await until(`location.pathname === '/motifs/tile' && !!document.querySelector('[role=img]')?.dataset.backend`) && (await wait(400), await page.run(closed))
  await page.move(900, 450)
  await wait(300)
  const wheelErrors = errorsSince(fromWheel)
  check(reached && marked && returned && wheelErrors.length === 0, `through the wheel, moving from the tile to a colour and back works without errors${wheelErrors.length ? `: ${wheelErrors.join(' | ')}` : ''}`)

  // Every item page, at desktop width and at phone width, as the search lists them.
  await page.press('f', command)
  await until(`!!document.querySelector('[cmdk-item]')`)
  const pages = await page.run(`[...new Set([...document.querySelectorAll('[cmdk-item]')].map(i => location.origin + i.dataset.href))]`)
  check(pages.length > 1, `the search lists ${pages.length} item pages`)
  await page.press('Escape')
  // A component's page shows its demo: a sheet of labelled rows, loaded after the page.
  const components = pages.filter(url => url.includes('/thread/component/'))
  const sheet = `!!document.querySelector('main [data-demo] section h2')`
  const documented = `(h => ['Usage', 'Examples', 'API'].every(t => h.includes(t)))([...document.querySelectorAll('main article h2')].map(h => h.textContent))`
  const loud = []
  const bare = []
  const undocumented = []
  for (const url of pages) {
    const from = page.logs.length
    await page.goto(url)
    await until(`!!document.querySelector('main > *')`)
    if (url.endsWith('/motifs/tile')) await until(`!!document.querySelector('[role=img]')?.dataset.backend`)
    if (components.includes(url) && !(await until(sheet))) bare.push(url.slice(BASE.length))
    if (components.includes(url) && !(await page.run(documented))) undocumented.push(url.slice(BASE.length))
    await wait(150)
    if (errorsSince(from).length) loud.push(`${url.slice(BASE.length)}: ${errorsSince(from).join(' | ')}`)
  }
  check(loud.length === 0, `every item page loads without console errors${loud.length ? `: ${loud.join('; ')}` : ''}`)
  check(components.length > 0 && bare.length === 0, `each of the ${components.length} component pages shows its demo${bare.length ? `, but not ${bare.join(', ')}` : ''}`)
  check(undocumented.length === 0, `each component page shows its docs: usage, examples and API${undocumented.length ? `, but not ${undocumented.join(', ')}` : ''}`)
  check(await page.run(`document.querySelectorAll('h1').length === 1 && !document.querySelector('aside') && !!document.querySelector('a[href="#main"]')`), 'a page has one h1, no side panel, and a link to skip to its content')

  // The playground: a control sets a prop, the part changes, and its code follows.
  await page.goto(`${BASE}/thread/component/button`)
  await until(`!!document.querySelector('[data-playground] button')`)
  await page.run(`document.getElementById('control-playground.variant').focus()`)
  await page.press('Enter')
  await until(`document.activeElement.getAttribute('role') === 'option'`)
  await page.press('ArrowDown')
  await until(`document.activeElement.textContent === 'outline'`)
  await page.press('Enter')
  check(await until(`document.querySelector('[data-playground] button').dataset.variant === 'outline' && document.querySelector('[data-playground]').parentElement.innerText.includes('<Button variant="outline">Press me</Button>')`), 'choosing a playground prop changes the part, and its code follows')

  // A dialog arrives as the brand's layers do: it rises into place trailing echoes of its outline, which merge and are
  // gone, and they never count as a second dialog. A menu only fades.
  await page.goto(`${BASE}/thread/component/dialog`)
  await until(`[...document.querySelectorAll('main button')].some(b => b.textContent === 'Rename project')`)
  await settled()
  const opened = `!!document.querySelector('[role=dialog]')`
  for (let i = 0; i < 20 && !(await page.run(opened)); i++) {
    await page.run(`[...document.querySelectorAll('main button')].find(b => b.textContent === 'Rename project').click()`)
    await wait(150)
  }
  const trailing = await until(`document.querySelector('[data-echo]:has(+ [data-slot=dialog-content])')?.childElementCount === 3`, 8)
  check(trailing && (await page.run(`document.querySelectorAll('[role=dialog]').length === 1 && document.querySelector('[role=dialog]').contains(document.activeElement)`)), 'a dialog arrives trailing three echoes, and only the dialog is a dialog, holding the focus')
  check(await until(`!document.querySelector('[data-echo]')`, 12), 'the echoes merge into the dialog and are gone')
  await page.press('Escape')
  await page.goto(`${BASE}/thread/component/dropdown-menu`)
  await until(`!!document.querySelector('main [data-slot=dropdown-menu-trigger]')`)
  // Away from the navigation first: a press outside it while it is open only closes it.
  await page.move(900, 450)
  await until(closed)
  await press(`document.querySelector('main [data-slot=dropdown-menu-trigger]')`)
  check(await until(`!!document.querySelector('[data-slot=dropdown-menu-content]')`) && (await page.run(`!document.querySelector('[data-echo]') && !/zoom|slide/.test(document.querySelector('[data-slot=dropdown-menu-content]').className)`)), 'a menu only fades in, with no echoes, zoom or travel')
  await page.press('Escape')

  // How components take the brand: thread ships its rules as items, and each rule's page shows why, where it does not
  // apply, its guarding test, and the way before the rule beside brgv's, which is the real component and so keeps to the rule.
  const RULE_IDS = ['blue-is-state', 'arrival', 'one-muted', 'reading-left']
  const ruleless = []
  for (const id of RULE_IDS) {
    await page.goto(`${BASE}/thread/rule/${id}`)
    const shown = await until(`!!document.querySelector('[data-demo=${JSON.stringify(id)}] [data-way=brgv]') && !!document.querySelector('[data-rule=why]') && !!document.querySelector('[data-rule=guard]')`)
    if (!shown) ruleless.push(id)
  }
  check(ruleless.length === 0, `each of thread's ${RULE_IDS.length} rules has a page with why, its guarding test and the way before it beside brgv's${ruleless.length ? `, but not ${ruleless.join(', ')}` : ''}`)
  await page.goto(`${BASE}/thread/rule/blue-is-state`)
  await until(`!!document.querySelector('[data-way=brgv] [data-sample=focus]')`)
  check(await page.run(`(() => { const edge = way => getComputedStyle(document.querySelector('[data-way=' + way + '] [data-sample=focus]')).borderTopColor; return edge('brgv') === 'rgb(61, 112, 255)' && edge('before') !== edge('brgv') })()`), 'the blue rule shows focus as a blue edge, beside the grey it had before')
  await page.goto(`${BASE}/thread/rule/one-muted`)
  await until(`!!document.querySelector('[data-sample=quiet]')`)
  check(await page.run(`(() => { const probe = document.createElement('span'); probe.className = 'text-muted-foreground'; document.body.append(probe); const want = getComputedStyle(probe).color; probe.remove(); return [...document.querySelectorAll('[data-sample=quiet]')].every(q => getComputedStyle(q).color === want) })()`), 'the Muted rule\'s quiet words are all the one Muted')
  await page.goto(`${BASE}/thread/rule/reading-left`)
  await until(`!!document.querySelector('[data-sample=reading] [data-slot=empty-description]')`)
  check(await page.run(`(() => { const left = slot => document.querySelector('[data-sample=reading] [data-slot=' + slot + ']').getBoundingClientRect().left; const align = getComputedStyle(document.querySelector('[data-sample=reading] [data-slot=empty-description]')).textAlign; return Math.abs(left('empty-title') - left('empty-description')) < 1 && (align === 'start' || align === 'left') })()`), 'the reading rule\'s words start at one left edge')
  await page.goto(`${BASE}/thread/rule/arrival`)
  await until(`!!document.querySelector('[data-way=brgv] button')`)
  await settled()
  for (let i = 0; i < 20 && !(await page.run(`!!document.querySelector('[role=dialog]')`)); i++) {
    await page.run(`document.querySelector('[data-way=brgv] button').click()`)
    await wait(150)
  }
  check((await until(`!!document.querySelector('[role=dialog]')`)) && (await page.run(`document.querySelectorAll('[role=dialog]').length === 1`)), 'the arrival rule\'s dialog opens as a single dialog')
  await page.press('Escape')

  // On a laptop the kept level would cover the page, so the closed menu is only its button.
  await page.resize(LAPTOP.width, LAPTOP.height)
  await page.goto(TILE)
  await until(`!!document.querySelector('[role=img]')?.dataset.backend`)
  check(await until(`${closed} && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 1 && ${barHidden} && ${BAR}.inert && ${menuAlone}`), `at ${LAPTOP.width} px wide the closed menu is only its button, at the left edge in the middle row`)
  check(await page.run(`${NAV}.getBoundingClientRect().right <= document.querySelector('main header').getBoundingClientRect().left`), `at ${LAPTOP.width} px wide the closed menu covers none of the page`)

  // A phone has no cursor: the mouse is left in the far corner, off the phone's screen, so the menu never counts it as inside.
  await page.move(LAPTOP.width - 10, LAPTOP.height - 10)
  await page.resize(PHONE.width, PHONE.height)
  const wide = []
  const covered = []
  // A demo scrolls in its own box, and the closed menu lies over the page's edge: no row may run under it.
  const demoWide = `(box => box.scrollWidth > box.clientWidth)(document.querySelector('main [data-demo]'))`
  const underBar = `(menu => [...document.querySelectorAll('main [data-demo] section')].some(row => row.getBoundingClientRect().left < menu.right))(${NAV}.getBoundingClientRect())`
  for (const url of pages) {
    await page.goto(url)
    await until(`!!document.querySelector('main > *')`)
    if (components.includes(url)) {
      await until(sheet)
      // A chart measures itself after its first frame, so a demo is given a moment to settle.
      if (!(await until(`!${demoWide}`, 8))) wide.push(url.slice(BASE.length))
      if (await page.run(underBar)) covered.push(url.slice(BASE.length))
    }
    if (await sideways()) wide.push(url.slice(BASE.length))
  }
  check(wide.length === 0, `nothing scrolls sideways at ${PHONE.width} px wide${wide.length ? `: ${wide.join(', ')}` : ''}`)
  check(covered.length === 0, `at ${PHONE.width} px wide every component's demo keeps clear of the closed menu${covered.length ? `, but not ${covered.join(', ')}` : ''}`)

  await page.goto(TILE)
  await until(`!!document.querySelector('[role=img] canvas')`, 80)
  check(drawn(await canvasShot()), `the tile is drawn at ${PHONE.width} px wide`)
  page.save(picture('tile-375.png'), (await page.shot()).png)
  check(await page.run(`(s => !!s && s.getBoundingClientRect().top >= document.querySelector('[role=img]').getBoundingClientRect().bottom)(document.querySelector('[role=slider]'))`) && !(await sideways()), 'at phone width the controls sit in the page under the tile, and nothing scrolls sideways')

  await page.goto(TILE)
  await until(`!!document.querySelector('[role=img] canvas')`, 80)
  check(await page.run(`${closed} && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 1 && ${barHidden} && ${BAR}.inert && ${menuAlone}`), 'at phone width the closed menu is only its button')
  await click(MENU)
  check(await until(`!${closed} && !${barHidden} && !${MENU}`), 'at phone width the menu button opens the menu, the bar in its place')
  await click(packageButton('@brgv/thread'))
  await until(`!!${entry('colour')}`)
  await click(entry('colour'))
  await until(`!!${entry('Interface')}`)
  await click(entry('Interface'))
  check(await until(`location.pathname === '/motifs/tile' && !!document.querySelector('nav a[href="/thread/colour/foreground"]')`), 'at phone width pressing an entry of the wheel opens its level, one at a time')
  await wait(500)
  await settled()
  const shown = `(a => a.left >= 0 && a.right <= innerWidth)(document.querySelector('nav ul[aria-label] a[href="/thread/colour/foreground"]').getBoundingClientRect())`
  check(await page.run(shown) && !(await sideways()), 'the deepest level is on screen and nothing scrolls sideways')
  page.save(picture('wheel-375.png'), (await page.shot()).png)
  await click(`document.querySelector('nav a[href="/thread/colour/foreground"]')`)
  check(await until(`location.pathname === '/thread/colour/foreground' && ${closed} && document.querySelectorAll('nav[aria-label=Packages] ul[aria-label]').length === 1 && ${BAR}.getBoundingClientRect().width === 0`), 'pressing an item goes to it and closes the menu to its button, the bar drawn back')
  check(await page.run(`${NAV}.getBoundingClientRect().right <= document.querySelector('main header').getBoundingClientRect().left`) && !(await sideways()), 'closed, the menu covers none of the page, and nothing scrolls sideways')
  page.save(picture('wheel-closed-375.png'), (await page.shot()).png)

  // A layout card: the test S's ribbon is drawn at desktop and phone width without console errors, a control
  // rebuilds it on the same stage, and a card with problems shows its reasons instead of the world: a turn too tight
  // for the path's width grows the path, but a straight too short to ease between two turns is refused.
  const fromRibbon = page.logs.length
  const ribbonShot = async () => {
    const clip = await page.run(`(r => ({ x: r.x, y: r.y, width: r.width, height: r.height }))(document.querySelector('[role=img]').getBoundingClientRect())`)
    let shot = await page.shot(clip)
    for (let i = 0; i < 40 && !drawn(shot); i++) { await wait(250); shot = await page.shot(clip) }
    await wait(300)
    return page.shot(clip)
  }
  const ribbonLabel = `document.querySelector('[role=img]').getAttribute('aria-label')`
  await page.resize(LAPTOP.width, LAPTOP.height)
  await page.goto(RIBBON)
  check(await until(`!!document.querySelector('[role=img]')?.dataset.backend`, 80), '/cards/runs/test-s opens the stage')
  const ribbonBefore = await ribbonShot()
  check(drawn(ribbonBefore) && (await page.run(ribbonLabel)).includes('350 m long and 30 m wide, in 3 lanes of 35 segments'), `the test S's ribbon is drawn: ${await page.run(ribbonLabel)}`)
  page.save(picture('ribbon-desktop.png'), (await page.shot()).png)
  await page.run(`window.firstCanvas = document.querySelector('[role=img] canvas'), document.querySelector('[role=slider][aria-label^="Lanes"]').focus()`)
  await page.press('ArrowDown')
  check(await until(`${ribbonLabel}.includes('20 m wide')`), 'moving the lanes slider rebuilds the ribbon, 20 m wide for 2 lanes')
  const ribbonWider = differing(ribbonBefore, await ribbonShot())
  check(ribbonWider > CHANGED && await page.run(`document.querySelector('[role=img] canvas') === window.firstCanvas`), `the picture changes on the same stage: ${(ribbonWider * 100).toFixed(1)}% of the canvas's pixels differ`)
  await page.run(`document.querySelector('[role=slider][aria-label^="Run 3: long"]').focus()`)
  await page.press('Home')
  check(await until(`document.querySelector('main').innerText.includes('Run 3 is 10 m; going from a left turn to a right turn needs at least 50 m between them.') && document.querySelector('[role=img]').hidden`), 'a card with problems shows its reasons instead of the world')
  const ribbonErrors = errorsSince(fromRibbon)
  check(ribbonErrors.length === 0, `the card page makes no console errors${ribbonErrors.length ? `: ${ribbonErrors.join(' | ')}` : ''}`)
  await page.resize(PHONE.width, PHONE.height)
  await page.goto(RIBBON)
  await until(`!!document.querySelector('[role=img]')?.dataset.backend`, 80)
  check(drawn(await ribbonShot()) && !(await sideways()), `the ribbon is drawn at ${PHONE.width} px wide, and nothing scrolls sideways`)
  page.save(picture('ribbon-375.png'), (await page.shot()).png)

  // The ride: a layer over the canvas scrolls natively, its range the path's length, and its scroll carries the
  // camera along the path. ⌘ + scroll still belongs to the wheel menu.
  const fromRide = page.logs.length
  const RIDER = `document.querySelector('[role=region][aria-label="Ride along the path"]')`
  const rideS = `+${RIDER}.dataset.s`
  /** Where the ride comes to rest, in metres along the path. */
  const rest = async () => {
    let seen = NaN
    for (let i = 0; i < 40; i++) {
      await wait(120)
      const now = await page.run(rideS)
      if (now === seen) return now
      seen = now
    }
    return seen
  }
  /** The canvas alone for a picture: the menu's kept level, which lies over its edge, and the focus ring hidden. */
  const ridePicture = async name => {
    await page.run(`${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
    await wait(100)
    page.save(picture(name), (await ribbonShot()).png)
    await page.run(`${NAV}.style.visibility = ''`)
  }
  check(await page.run(`!!${RIDER} && ${RIDER}.tabIndex === 0 && ${RIDER}.scrollHeight - ${RIDER}.clientHeight === 3500`), 'the card page rides by default: a focusable layer labelled "Ride along the path" lies over the canvas, its scroll range the path\'s 350 m')
  const phoneStart = await ribbonShot()
  await page.run(`${RIDER}.scrollTop = 1200`)
  const phoneS = await rest()
  const phoneMoved = differing(phoneStart, await ribbonShot())
  check(Math.abs(phoneS - 120) < 0.5 && phoneMoved > CHANGED, `at ${PHONE.width} px a touch-like scroll of the layer moves the ride to ${phoneS} m, and the picture changes: ${(phoneMoved * 100).toFixed(1)}% of the canvas's pixels differ`)
  await page.resize(WIDE.width, WIDE.height)
  await page.goto(RIBBON)
  await until(`!!document.querySelector('[role=img]')?.dataset.backend`, 80)
  const rideStart = await ribbonShot()
  check(await page.run(rideS) === 0, 'the ride starts at 0 m')
  await ridePicture('ride-start.png')
  const [rx, ry] = await page.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${RIDER}.getBoundingClientRect())`)
  await page.move(rx, ry)
  await page.wheel(rx, ry, 0, 300)
  const wheeled = await rest()
  const rideWheel = differing(rideStart, await ribbonShot())
  check(wheeled > 20 && rideWheel > CHANGED, `scrolling the wheel over the canvas rides to ${wheeled} m, and the picture changes: ${(rideWheel * 100).toFixed(1)}% of the canvas's pixels differ`)
  await page.run(`${RIDER}.focus()`)
  await page.press('ArrowDown')
  const arrowed = await rest()
  check(await page.run(`document.activeElement === ${RIDER}`) && arrowed > wheeled, `with the layer focused, the down arrow rides on, from ${wheeled} m to ${arrowed} m`)
  await page.press('End')
  const ended = await rest()
  check(Math.abs(ended - 350) < 0.5, `and End rides to the end, ${ended} m`)
  await page.press('Home')
  check(await rest() === 0, 'and Home back to the start')
  // The lean along the S: 8 frames evenly spaced from 0 m to the end of the second turn, side by side in one picture.
  const STRIP = { frames: 8, to: 300, width: 720 }
  const stripFrames = []
  await page.run(`${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
  for (let i = 0; i < STRIP.frames; i++) {
    await page.run(`${RIDER}.scrollTop = ${Math.round((i * STRIP.to * 10) / (STRIP.frames - 1))}`)
    stripFrames.push({ s: await rest(), shot: await ribbonShot() })
  }
  await page.run(`${NAV}.style.visibility = ''`)
  const strip = await page.run(`(async () => {
    const frames = await Promise.all(${JSON.stringify(stripFrames.map(f => f.shot.png.toString('base64')))}.map(async b => createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob())))
    const [w, h] = [${STRIP.width}, Math.round((frames[0].height * ${STRIP.width}) / frames[0].width)]
    const canvas = new OffscreenCanvas(w * frames.length, h)
    frames.forEach((frame, i) => canvas.getContext('2d').drawImage(frame, i * w, 0, w, h))
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer())
    let text = ''
    for (const b of bytes) text += String.fromCharCode(b)
    return btoa(text)
  })()`)
  page.save(picture('ride-roll-strip.png'), Buffer.from(strip, 'base64'))
  check(stripFrames.every(f => drawn(f.shot)), `the ride along the S is drawn at ${stripFrames.map(f => `${Math.round(f.s)} m`).join(', ')}`)
  // From the straight before it, looking into the banked left turn.
  await page.run(`${RIDER}.scrollTop = 600`)
  await rest()
  await ridePicture('ride-bend.png')
  await page.move(rx, ry)
  const scrolledBefore = await page.run(`${RIDER}.scrollTop`)
  await page.wheel(rx, ry, 0, 40, MODIFIERS.command)
  check(await until(`!${closed}`) && await page.run(`${RIDER}.scrollTop`) === scrolledBefore, '⌘ + scroll over the card opens the wheel menu and leaves the ride where it was')
  await page.press('Escape')
  await until(closed)
  await page.run(`document.getElementById('control-view').focus()`)
  await page.press('Enter')
  await until(`document.activeElement.getAttribute('role') === 'option'`)
  await page.press('ArrowDown')
  await until(`document.activeElement.textContent === 'overview'`)
  await page.press('Enter')
  check(await until(`!${RIDER} && document.getElementById('control-view').textContent === 'overview'`), 'the view control switches to the overview, with no ride layer')
  // The control sits below the canvas, so the page has scrolled to it; back to the top to see the whole canvas.
  // The menu's kept level lies over the canvas's edge, so it is hidden for the picture.
  await page.run(`document.querySelector('main').closest('[data-slot=scroll-area-viewport]').scrollTop = 0, ${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
  await wait(300)
  const whole = await ribbonShot()
  await page.run(`${NAV}.style.visibility = ''`)
  const filled = extent(whole, FRAME_CORNER)
  check(filled.inside && Math.max(filled.across, filled.down) > 0.85, `the overview shows the whole ribbon filling the canvas: ${(filled.across * 100).toFixed(0)}% across, ${(filled.down * 100).toFixed(0)}% down`)
  page.save(picture('ride-overview.png'), whole.png)
  const rideErrors = errorsSince(fromRide)
  check(rideErrors.length === 0, `the ride makes no console errors${rideErrors.length ? `: ${rideErrors.join(' | ')}` : ''}`)

  // The world's rules: each example card passes and is drawn, or is refused with its sentence, and each rule's page
  // shows its numbers.
  const fromRules = page.logs.length
  await page.resize(LAPTOP.width, LAPTOP.height)
  const EXAMPLES = { 'long-sweep': '400 m long and 30 m wide', hairpin: '310 m long and 30 m wide', chicane: '250 m long and 30 m wide', oval: '600 m long and 30 m wide', narrow: '500 m long and 10 m wide', wide: '580 m long and 50 m wide', 'mobius-ring': '380 m long and 30 m wide', 'small-mobius-ring': '190 m long and 10 m wide', 'mobius-oval': '1200 m long and 30 m wide', 'mobius-circle': '500 m long and 30 m wide', 'full-twist': '1200 m long and 30 m wide' }
  const examplesDrawn = []
  for (const [id, label] of Object.entries(EXAMPLES)) {
    await page.goto(`${BASE}/cards/runs/${id}`)
    await until(`!!document.querySelector('[role=img]')?.dataset.backend`, 80)
    if (drawn(await ribbonShot()) && (await page.run(ribbonLabel)).includes(label)) examplesDrawn.push(id)
  }
  check(examplesDrawn.length === Object.keys(EXAMPLES).length, `each passing example is drawn: ${examplesDrawn.join(', ')}`)
  // A Möbius strip brings the rider home on the same face only after two laps, so its ride is two laps long.
  await page.goto(`${BASE}/cards/runs/mobius-oval`)
  await until(`!!document.querySelector('[role=img]')?.dataset.backend && !!document.querySelector('[aria-label="Ride along the path"]')`, 80)
  const mobiusRange = await page.run(`(r => r.scrollHeight - r.clientHeight)(document.querySelector('[aria-label="Ride along the path"]'))`)
  check(mobiusRange === 2 * 1200 * 10, `the Möbius oval's ride is two laps long: ${mobiusRange} px of scrolling`)
  // The Möbius rings: each loop's overview looks from low down and fills the canvas; the around view turns the camera
  // once round the ring over its scrolling, and the picture changes as it turns.
  const chooseView = async (n, name) => {
    await page.run(`document.getElementById('control-view').focus()`)
    await page.press('Enter')
    await until(`document.activeElement.getAttribute('role') === 'option'`)
    for (let i = 0; i < n; i++) await page.press('ArrowDown')
    await until(`document.activeElement.textContent === '${name}'`)
    await page.press('Enter')
    await until(`document.getElementById('control-view').textContent === '${name}'`)
    await page.run(`document.querySelector('main').closest('[data-slot=scroll-area-viewport]').scrollTop = 0, ${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
    await wait(300)
  }
  const AROUND = `document.querySelector('[role=region][aria-label="Turn around the path"]')`
  for (const ring of ['mobius-ring', 'small-mobius-ring']) {
    await page.goto(`${BASE}/cards/runs/${ring}`)
    await until(`!!document.querySelector('[role=img]')?.dataset.backend && !!document.querySelector('[aria-label="Ride along the path"]')`, 80)
    await chooseView(1, 'overview')
    const seen = extent(await ribbonShot(), FRAME_CORNER)
    check(seen.inside && Math.max(seen.across, seen.down) > 0.7, `the ${ring}'s overview shows the whole ring filling the canvas: ${(seen.across * 100).toFixed(0)}% across, ${(seen.down * 100).toFixed(0)}% down`)
    await page.run(`${NAV}.style.visibility = ''`)
    await chooseView(2, 'around')
    check(await until(`!!${AROUND}`) && await page.run(`(r => r.scrollHeight - r.clientHeight)(${AROUND})`) === 3600, `the ${ring}'s around view scrolls 3600 px for one turn`)
    const turnedTo = async turn => {
      await page.run(`${AROUND}.scrollTop = ${turn * 10}`)
      await until(`Math.abs(+${AROUND}.dataset.turn - ${turn}) < 0.01`, 60)
      return ribbonShot()
    }
    const [start, quarter] = [await turnedTo(0), await turnedTo(90)]
    let changed = 0
    for (let y = 0; y < start.height; y += 2) for (let x = 0; x < start.width; x += 2) if (start.at(x, y).some((v, k) => Math.abs(v - quarter.at(x, y)[k]) > 8)) changed++
    const share = changed / ((start.width >> 1) * (start.height >> 1))
    check(share > 0.05 && extent(quarter, FRAME_CORNER).inside, `turning a quarter round the ${ring} changes the picture (${(share * 100).toFixed(0)}% of it) and keeps the ring on the canvas`)
    await page.run(`${AROUND}.focus()`)
    await page.press('End')
    check(await until(`Math.abs(+${AROUND}.dataset.turn - 360) < 0.01`, 60), `End turns the ${ring}'s around view the whole way round`)
    await page.run(`${NAV}.style.visibility = ''`)
  }
  // Tiles: a card is drawn as tiles by default, one a cell bent onto the surface; the draw control switches to the
  // strip; each trial effect changes the picture and then settles.
  const chooseOption = async (key, n, name) => {
    await page.run(`${NAV}.style.visibility = '', document.getElementById('control-${key}').focus()`)
    await page.press('Enter')
    await until(`document.activeElement.getAttribute('role') === 'option'`)
    for (let i = 0; i < n; i++) {
      await page.press('ArrowDown')
      await wait(80)
    }
    await until(`document.activeElement.textContent === '${name}'`)
    await page.press('Enter')
    await until(`document.getElementById('control-${key}').textContent === '${name}'`)
    await page.run(`document.querySelector('main').closest('[data-slot=scroll-area-viewport]').scrollTop = 0, ${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
  }
  const TILED = { 'test-s': '105 tiles on a path 350 m long', 'mobius-ring': '114 tiles on a path 380 m long' }
  for (const [id, label] of Object.entries(TILED)) {
    await page.goto(`${BASE}/cards/runs/${id}`)
    await until(`!!document.querySelector('[role=img]')?.dataset.backend && document.querySelector('[role=img]').dataset.draw === 'tiles'`, 80)
    check(drawn(await ribbonShot()) && (await page.run(ribbonLabel)).includes(label), `/cards/runs/${id} is drawn as tiles by default: ${await page.run(ribbonLabel)}`)
  }
  const tilesShot = await ribbonShot()
  await chooseOption('draw', 1, 'strip')
  check(await until(`document.querySelector('[role=img]').dataset.draw === 'strip' && ${ribbonLabel}.startsWith('A ribbon 380 m long')`) && drawn(await ribbonShot()), 'the draw control switches the Möbius ring to the strip')
  const stripChanged = differing(tilesShot, await ribbonShot())
  check(stripChanged > 0 && stripChanged < 0.05, `and the strip looks as the tiles do, but for where their corners meet: ${(stripChanged * 100).toFixed(2)}% of the canvas's pixels differ`)
  await page.run(`${NAV}.style.visibility = ''`)
  const BOX = `document.querySelector('[role=img]')`
  for (const [n, effect, at] of [[1, 'build', 0], [2, 'lift', 40], [3, 'fade', 0]]) {
    await page.goto(RIBBON)
    await until(`!!${BOX}?.dataset.backend && ${BOX}.dataset.draw === 'tiles' && !!${RIDER}`, 80)
    await page.run(`${RIDER}.scrollTop = ${at * 10}`)
    await rest()
    await page.run(`${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
    const still = await ribbonShot()
    await chooseOption('effect', n, effect)
    const clip = await page.run(`(r => ({ x: r.x, y: r.y, width: r.width, height: r.height }))(${BOX}.getBoundingClientRect())`)
    const playing = differing(still, await page.shot(clip))
    const settled = await until(`${BOX}.dataset.effect === '${effect}' && ${BOX}.dataset.settled === 'true'`, 20)
    const after = differing(still, await ribbonShot())
    // Measured against the tiles drawn, not the whole canvas: the frame is tall and narrow, and the far path, where
    // fade works, is mostly out of it.
    const changed = (effect === 'build' ? playing : after) / litShare(still)
    check(changed > CHANGED && settled && (effect !== 'build' || after < CHANGED), `the ${effect} effect changes the tiles (${(changed * 100).toFixed(1)}% of what is drawn) and settles${effect === 'build' ? `, back to the tiles at rest (${(after * 100).toFixed(1)}% differ)` : ''}`)
    await page.run(`${NAV}.style.visibility = ''`)
  }

  // Swatch's home: one lane round the ring of packages, a card standing on every station's tile. The first time it is
  // shown it opens: the loading screen leaves the logo in space, the camera turns down to the terrain seen from above
  // and falls to the first station, where the first card faces the rider and the header and the wheel menu arrive; a
  // key hurries it, and asked for less motion there is none of it. The arrow keys, the wheel and a number ride to the
  // stations and settle before a card, one station a scroll; a card's button opens its package; coming back to the
  // home builds the tiles in without the opening; nothing scrolls sideways at phone width.
  const fromHome = page.logs.length
  const RING = `document.querySelector('[role=region][aria-label^="Ride round the packages"]')`
  const nearCard = `document.querySelector('[data-slot=card][data-near=true]')`
  // At rest on station k, counted from 0 (-1 is the last): the ride has stopped and that station's card is the near one.
  const settledOn = (k, tries = 60) => until(`!('riding' in ${RING}.dataset) && [...document.querySelectorAll('[data-slot=card]')].at(${k}) === ${nearCard}`, tries)
  /** How much of a picture's rows from `from` to `to` (shares of its height) is not the dark of the sky. */
  const rowsLit = (shot, from, to) => {
    const [top, bottom] = [Math.floor(shot.height * from), Math.floor(shot.height * to)]
    let n = 0
    for (let y = top; y < bottom; y++) for (let x = 0; x < shot.width; x++) if (shot.at(x, y).some(v => v > 8)) n++
    return n / (shot.width * Math.max(1, bottom - top))
  }
  const lowerShare = shot => rowsLit(shot, 0.75, 1)
  // The opening: the beat it is in is on the stage, the logo is laid into the world, and until it is at the first
  // station the header is clear and the wheel menu is held back.
  const BEAT = `document.querySelector('[role=img][data-beat]')?.dataset.beat`
  const MARK = `document.querySelector('[role=img][data-beat] + [aria-hidden=true]')`
  const HEADER = `document.querySelector('header')`
  const HELD = `!!document.querySelector('[data-hold-menu]')`
  await page.resize(LAPTOP.width, LAPTOP.height)
  const shownFrom = Date.now()
  await page.goto(`${BASE}/`)
  const LOADING = `document.querySelector('[role=status][aria-label="Opening the terrain"]')`
  check(await page.run(`!!${LOADING} && !${LOADING}.hasAttribute('data-typed') && ${LOADING}.querySelectorAll('svg use[data-l]').length === 4`), 'the home page opens on the loading screen, where brgv is typed a letter at a time')
  check(await until(`!!document.querySelector('[role=img]')?.dataset.backend && !!${RING}`, 80), 'the home page opens the stage, with the terrain to ride over it')
  check(await until(`!${LOADING}`, 80) && Date.now() - shownFrom >= 2500, 'the loading screen stays its 3 s, then leaves once the stage is open')
  const openingFrom = Date.now()
  const inSpace = await page.shot()
  const logoSeen = await page.run(`(m => { if (!m) return null; const r = m.getBoundingClientRect(); return { seen: getComputedStyle(m).visibility === 'visible', x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight, wide: r.width / innerWidth } })(${MARK})`)
  check(await page.run(`${BEAT} === 'logo'`) && logoSeen?.seen && Math.abs(logoSeen.x - 0.5) < 0.05 && Math.abs(logoSeen.y - 0.5) < 0.1 && logoSeen.wide > 0.2 && rowsLit(inSpace, 0.75, 1) < 0.02,
    `the loading screen leaves the logo standing in space: in the middle of the frame, ${((logoSeen?.wide ?? 0) * 100).toFixed(0)}% of its width, with no land in sight`)
  check(await page.run(`!document.querySelector('[data-slot=card]') && getComputedStyle(${HEADER}).opacity === '0' && ${HELD}`), 'during the opening there is only the world: no cards, the header clear and the wheel menu held back')
  page.save(picture('home-opening-logo.png'), inSpace.png)
  check(await until(`${BEAT} === 'top'`, 40), 'the camera turns down from the logo to the terrain')
  await wait(200)
  const fromAbove = await page.shot()
  const [sky, land] = [rowsLit(fromAbove, 0, 0.25), rowsLit(fromAbove, 0.25, 1)]
  check(sky > 0.3 && land > 0.3 && await page.run(`getComputedStyle(${MARK}).visibility === 'hidden'`), `from above the terrain fills the frame, top to bottom (${(sky * 100).toFixed(0)}% of the top quarter is land, where the sky is at a station), and the logo has left it`)
  page.save(picture('home-opening-top.png'), fromAbove.png)
  const there = await until(`${BEAT} === 'station' && !!${nearCard}`, 60)
  const openingTook = (Date.now() - openingFrom) / 1000
  check(there && openingTook > 5 && await page.run(`!${MARK} && !${HELD}`), `it falls to the first station in ${openingTook.toFixed(1)} s, where the ride takes over, the logo is gone and the wheel menu is let in`)
  await wait(1500)
  check(await page.run(`getComputedStyle(${HEADER}).opacity === '1'`), 'the header has arrived with the cards')
  await page.run(`${NAV}.style.visibility = 'hidden'`)
  const homeStart = await page.shot()
  const ground = lowerShare(homeStart)
  check(ground > 0.3 && rowsLit(homeStart, 0, 0.25) < 0.05 && await settledOn(0), `the terrain's tiles have built in under the rider (${(ground * 100).toFixed(0)}% of the lowest quarter is tiles), resting on the first card's tile`)
  check(await page.run(`${nearCard}?.getAttribute('aria-label') === 'Station 1: thread' && ${nearCard}.dataset.hover === '0.50' && [...document.querySelectorAll('[data-slot=card]:not([data-near=true])')].every(c => c.dataset.hover === '0.00') && getComputedStyle(${nearCard}).visibility === 'visible' && ${nearCard}.getBoundingClientRect().width > 150`), 'once the tiles are in, thread’s card stands on its tile’s middle, square to the view, hovering 0.5 m over it, near enough to read')
  page.save(picture('home-desktop.png'), homeStart.png)
  await page.run(`${NAV}.style.visibility = ''`)
  // A station a package, in the bar's order, round the terrain's lane.
  const stations = await page.run(`[...document.querySelectorAll('[data-slot=card]')].map(c => c.getAttribute('aria-label').replace(/^Station \\d+: /, ''))`)
  await page.run(`${RING}.focus()`)
  await page.press('ArrowRight')
  check(await settledOn(1) && await page.run(`${nearCard}?.getAttribute('aria-label') === 'Station 2: ${stations[1]}' && document.querySelector('main [aria-live]').textContent.startsWith('Station 2 of ${stations.length}: ${stations[1]}')`), `the right arrow rides to the next station, and the ${stations[1]} card is the near one`)
  const [ringX, ringY] = [LAPTOP.width * 0.75, LAPTOP.height * 0.85]
  await page.wheel(ringX, ringY, 0, 300)
  check(await settledOn(2), `one scroll rides one station on, and settles before the ${stations[2]} card`)
  await page.press('1')
  check(await settledOn(0), `the 1 key rides back to the ${stations[0]} card, the shorter way round`)
  await page.wheel(ringX, ringY, 0, -1000)
  check(await settledOn(-1), 'one scroll back, however far, rides one station back, past the start, round the lane without end')
  await page.wheel(ringX, ringY, 0, 300)
  await settledOn(0)
  await page.press('ArrowRight')
  await settledOn(1)
  const open = await page.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${nearCard}.querySelector('a').getBoundingClientRect())`)
  await page.click(...open)
  check(await until(`location.pathname === '/logo/look/main'`), 'pressing Open on logo’s card goes to its first item')
  // Back at the home without the page loading anew, the opening has been seen: the tiles build in under the first card.
  await wait(500)
  await page.run('history.back()')
  let [replayed, backHome] = [false, false]
  for (let i = 0; i < 80 && !backHome; i++) {
    replayed ||= await page.run(`location.pathname === '/' && ${BEAT} !== undefined`)
    backHome = await page.run(`location.pathname === '/' && !!${nearCard}`)
    if (!backHome) await wait(250)
  }
  check(backHome && !replayed && await settledOn(0), 'coming back to the home, the tiles build in under the first card without the opening')
  // Asked for less motion, there is no opening: the loading screen gives way to the first station.
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await page.goto(`${BASE}/`)
  let [moved, stood] = [false, false]
  for (let i = 0; i < 80 && !stood; i++) {
    moved ||= await page.run(`['logo', 'tilt', 'top', 'fall'].includes(${BEAT})`)
    stood = await page.run(`!!${nearCard} && !${LOADING}`)
    if (!stood) await wait(100)
  }
  check(stood && !moved && await settledOn(0), 'asked for less motion, the home is at its first station with no opening')
  await page.send('Emulation.setEmulatedMedia', { features: [] })
  await page.resize(PHONE.width, PHONE.height)
  await page.goto(`${BASE}/`)
  await until(`!!document.querySelector('[role=img]')?.dataset.backend && !!${RING}`, 80)
  await until(`!${LOADING}`, 80)
  // A key during the opening hurries it: it is at the first station well before the 7 s it has left.
  const hurriedFrom = Date.now()
  await page.press('ArrowDown')
  const hurried = await until(`${BEAT} === 'station' && !!${nearCard}`, 60)
  const hurriedTook = (Date.now() - hurriedFrom) / 1000
  check(hurried && hurriedTook < 4.5, `a key during the opening hurries it to the first station, in ${hurriedTook.toFixed(1)} s`)
  await wait(1500)
  check(!(await page.run('document.documentElement.scrollWidth > window.innerWidth')) && await page.run(`getComputedStyle(${nearCard}).visibility === 'visible'`), 'at phone width the first card shows and nothing scrolls sideways')
  page.save(picture('home-375.png'), (await page.shot()).png)
  const homeErrors = errorsSince(fromHome)
  check(homeErrors.length === 0, `the home page makes no console errors${homeErrors.length ? `: ${homeErrors.join(' | ')}` : ''}`)
  await page.resize(LAPTOP.width, LAPTOP.height)

  // A ring: a platform drawn as the path it is, one lane closed round. Its tiles are bent along it by default, half a metre
  // apart; one with too few tiles round is refused.
  await page.goto(`${BASE}/cards/ring/ring`)
  await until(`!!${BOX}?.dataset.backend && ${BOX}.dataset.settled === 'true'`, 80)
  await page.run(`${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
  const ringShot = await ribbonShot()
  check(drawn(ringShot) && (await page.run(ribbonLabel)) === '20 tiles on a path 200 m long and 10 m wide, in 1 lane of 20 segments' && (await page.run(`${BOX}.dataset.flat`)) === 'false', `/cards/ring/ring is drawn as bent tiles: ${await page.run(ribbonLabel)}`)
  page.save(picture('ring-ride.png'), ringShot.png)
  await page.run(`${NAV}.style.visibility = ''`)
  await page.goto(`${BASE}/cards/ring/too-small`)
  check(await until(`document.querySelector('main')?.innerText.includes('a ring is at least 13 tiles round')`), 'a ring 10 tiles round is refused in a sentence, with nothing drawn')

  // A sphere: a platform rather than a path. It is drawn as tiles, and a camera that stays sees it roll under it the
  // way it is pushed, any way and without end: by the wheel (a touchpad's two fingers), the arrow keys and a drag, in
  // the ride view and in the overview, which sees the whole of it. Nothing scrolls. One with too few tiles round is
  // refused.
  const TURNER = `document.querySelector('[role=region][aria-label="Turn the sphere"]')`
  const turnedTo = `${TURNER}.dataset.turn`
  const rolledTo = (turn, tries = 60) => until(`${turnedTo} === ${JSON.stringify(turn)} && !('rolling' in ${TURNER}.dataset)`, tries)
  // Turns as the layer reports them: a quaternion's x, y, z and w. 125 m ahead is 112.5° about the left-right axis.
  const [UNTURNED, AHEAD_125, QUARTER_AHEAD, ROUND, QUARTER_LEFT, AHEAD_40] = ['0.0000 0.0000 0.0000 1.0000', '0.0000 -0.8315 0.0000 0.5556', '0.0000 -0.7071 0.0000 0.7071', '0.0000 0.0000 0.0000 -1.0000', '0.7071 0.0000 0.0000 0.7071', '0.0000 -0.3090 0.0000 0.9511']
  await page.goto(`${BASE}/cards/sphere/sphere`)
  await until(`!!${BOX}?.dataset.backend && !!${TURNER}`, 80)
  await page.run(`${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
  const sphereStart = await ribbonShot()
  check(drawn(sphereStart) && (await page.run(ribbonLabel)).startsWith('510 tiles on a sphere 127.324 m across: 19 rings of tiles round its axis, 40 round its equator'), `/cards/sphere/sphere is drawn as tiles: ${await page.run(ribbonLabel)}`)
  page.save(picture('sphere-ride.png'), sphereStart.png)
  check(await page.run(`${TURNER}.tabIndex === 0 && ${TURNER}.scrollHeight === ${TURNER}.clientHeight && ${TURNER}.scrollWidth === ${TURNER}.clientWidth && ${turnedTo} === '${UNTURNED}'`), 'a focusable layer labelled "Turn the sphere" lies over the canvas, with nothing to scroll: no beginning and no end')
  const [sphereX, sphereY] = await page.run(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${TURNER}.getBoundingClientRect())`)
  const pageAt = `(m => [scrollX, scrollY, m.scrollLeft, m.scrollTop].join())(document.querySelector('main').closest('[data-slot=scroll-area-viewport]') ?? document.scrollingElement)`
  const pageBefore = await page.run(pageAt)
  await page.wheel(sphereX, sphereY, 0, 1250)
  const sphereAhead = await rolledTo(AHEAD_125)
  const sphereTurned = differing(sphereStart, await ribbonShot())
  check(sphereAhead && sphereTurned > CHANGED && (await page.run(pageAt)) === pageBefore, `scrolling 1250 px down over it rolls the sphere 125 m ahead, and the picture changes (${(sphereTurned * 100).toFixed(1)}% of the canvas's pixels differ); the page stays where it was`)
  await page.wheel(sphereX, sphereY, 0, 2750)
  const sphereRound = await rolledTo(ROUND)
  const sphereHome = differing(sphereStart, await ribbonShot())
  check(sphereRound && sphereHome < CHANGED, `2750 px more and it is once round, back to the picture it began with: ${(sphereHome * 100).toFixed(2)}% of the canvas's pixels differ`)
  await page.wheel(sphereX, sphereY, 0, 20000)
  const sphereOn = await rolledTo(UNTURNED)
  await page.wheel(sphereX, sphereY, 0, -4000)
  const sphereBack = await rolledTo(ROUND)
  await page.wheel(sphereX, sphereY, 0, -4000)
  check(sphereOn && sphereBack && (await rolledTo(UNTURNED)), 'it rolls on without end: five turns more, then two turns back past where it began')
  await page.wheel(sphereX, sphereY, 1000, 0)
  const sphereLeft = await rolledTo(QUARTER_LEFT)
  const sphereSide = differing(sphereStart, await ribbonShot())
  check(sphereLeft && sphereSide > CHANGED, `scrolling 1000 px sideways rolls it a quarter turn that way, bringing a pole's round tile under the camera: ${(sphereSide * 100).toFixed(1)}% of the canvas's pixels differ`)
  page.save(picture('sphere-pole.png'), (await ribbonShot()).png)
  await page.wheel(sphereX, sphereY, -1000, 0)
  await rolledTo(UNTURNED)
  await page.wheel(sphereX, sphereY, 300, 400)
  const sphereSlant = await rolledTo('0.2296 -0.3061 0.0000 0.9239')
  await page.wheel(sphereX, sphereY, -300, -400)
  check(sphereSlant && (await rolledTo(UNTURNED)), 'scrolling on a slant rolls it on a slant, 50 m straight that way, and the same back undoes it')
  await page.run(`${TURNER}.focus()`)
  for (let i = 0; i < 10; i++) await page.press('ArrowUp')
  const sphereKeyed = await rolledTo(QUARTER_AHEAD)
  for (let i = 0; i < 10; i++) await page.press('ArrowDown')
  const sphereKeyedBack = await rolledTo(UNTURNED)
  for (let i = 0; i < 10; i++) await page.press('ArrowLeft')
  const sphereKeyedLeft = await rolledTo(QUARTER_LEFT)
  for (let i = 0; i < 10; i++) await page.press('ArrowRight')
  check(sphereKeyed && sphereKeyedBack && sphereKeyedLeft && (await rolledTo(UNTURNED)), 'the arrow keys roll it a tile a press: ten up are a quarter turn ahead, ten down undo it, and left and right roll it sideways')
  await page.run(`document.activeElement?.blur()`)
  await page.drag(sphereX, sphereY + 200, sphereX, sphereY - 200)
  const sphereDragged = await rolledTo(AHEAD_40)
  await page.drag(sphereX, sphereY - 200, sphereX, sphereY + 200)
  check(sphereDragged && (await rolledTo(UNTURNED)), 'a drag rolls it the way it goes: 400 px up is 40 m ahead, and held still before it is let go, it does not roll on')
  // Two trials: a gap between the tiles, and the tiles laid flat, not bent. Both redraw the sphere as it was turned.
  const sphereBent = await ribbonShot()
  const bentTriangles = +(await page.run(`${BOX}.dataset.triangles`))
  await page.run(`${NAV}.style.visibility = '', document.querySelector('[role=slider][aria-label^="Gap"]').focus()`)
  for (let i = 0; i < 5; i++) await page.press('ArrowRight')
  const gapSet = await until(`${BOX}.dataset.gap === '0.5' && ${ribbonLabel}.endsWith('a round tile at each pole, 0.5 m apart')`)
  await page.run(`document.querySelector('main').closest('[data-slot=scroll-area-viewport]').scrollTop = 0, ${NAV}.style.visibility = 'hidden', document.activeElement?.blur()`)
  const sphereApart = await ribbonShot()
  const gapChanged = differing(sphereBent, sphereApart)
  check(gapSet && gapChanged > CHANGED, `the gap control leaves 0.5 m between the tiles: ${(gapChanged * 100).toFixed(1)}% of the canvas's pixels differ`)
  page.save(picture('sphere-gap.png'), sphereApart.png)
  await chooseOption('tiles', 1, 'flat')
  const flatLaid = await until(`${BOX}.dataset.laid === 'flat' && ${ribbonLabel}.endsWith('a round tile at each pole, laid flat, 0.5 m apart')`)
  const sphereFlat = await ribbonShot()
  const [flatChanged, flatTriangles] = [differing(sphereApart, sphereFlat), +(await page.run(`${BOX}.dataset.triangles`))]
  check(flatLaid && drawn(sphereFlat) && flatChanged > 0 && flatTriangles < bentTriangles / 2 && (await page.run(turnedTo)) === UNTURNED, `the tiles control lays the tiles flat, the same gap apart: plates with straight sides, ${flatTriangles} triangles for the bent tiles' ${bentTriangles}, and ${(flatChanged * 100).toFixed(1)}% of the canvas's pixels differ`)
  page.save(picture('sphere-flat.png'), sphereFlat.png)
  await chooseOption('view', 1, 'overview')
  await until(`${BOX}.dataset.view === 'overview'`)
  const sphereWhole = await ribbonShot()
  const sphereSeen = extent(sphereWhole, FRAME_CORNER)
  check(sphereSeen.inside && sphereSeen.down > 0.7, `the overview shows the sphere on the canvas, flat tiles 0.5 m apart, its lit side filling it: ${(sphereSeen.across * 100).toFixed(0)}% across, ${(sphereSeen.down * 100).toFixed(0)}% down`)
  page.save(picture('sphere-overview.png'), sphereWhole.png)
  await page.wheel(sphereX, sphereY, 430, 550)
  const overviewAt = await until(`${turnedTo} !== '${UNTURNED}' && !${TURNER}.dataset.rolling`, 60)
  // The globe is plain but for its tiles' lines, so little of the picture changes as it rolls.
  const overviewTurned = differing(sphereWhole, await ribbonShot())
  check(overviewAt && overviewTurned > CHANGED / 4 && extent(await ribbonShot(), FRAME_CORNER).inside, `scrolling rolls the sphere in the overview too (${(overviewTurned * 100).toFixed(1)}% of the picture changes), and it stays on the canvas`)
  await page.run(`${NAV}.style.visibility = ''`)
  await page.goto(`${BASE}/cards/sphere/too-small`)
  check(await until(`document.querySelector('main').innerText.includes('The sphere is 6 tiles round; a sphere is at least 8 tiles round') && document.querySelector('[role=img]').hidden`), '/cards/sphere/too-small is refused: a sphere is at least 8 tiles round')

  const REFUSED = { 'no-room': 'Run 3 is 10 m; going from a left turn to a right turn needs at least 50 m between them.', 'twist-too-short': 'A half twist needs at least 180 m of loop to turn at most 1° per metre; this loop is 150 m.' }
  for (const [id, sentence] of Object.entries(REFUSED)) {
    await page.goto(`${BASE}/cards/runs/${id}`)
    check(await until(`document.querySelector('main').innerText.includes(${JSON.stringify(sentence)}) && document.querySelector('[role=img]').hidden`), `/cards/runs/${id} is refused: "${sentence}"`)
  }
  const RULE_VALUES = { bends: ['0.036°/m per m', '20 m'], lean: ['64 m', '20°', '45°'], 'lean-leads': ['2 ×'], camera: ['1 × width', '0.4 × width', '1.3 × width', '0.2 s', '10 px per m'], tightest: ['2 × width'], clearance: ['2 m'], 'room': ['Uses Smooth bends'], twist: ['Uses Smoothness'], sphere: ['10 m'], 'sphere-ride': ['3 lanes', 'Uses One camera, sized from the width, Tightest bend'], 'smallest-sphere': ['8 tiles'] }
  const unshown = []
  for (const [id, values] of Object.entries(RULE_VALUES)) {
    await page.goto(`${BASE}/cards/rule/${id}`)
    await until(`!!document.querySelector('main h2')`)
    const text = await page.run(`document.querySelector('main').innerText`)
    for (const value of values) if (!text.includes(value)) unshown.push(`${id}: ${value}`)
  }
  check(unshown.length === 0, `each rule's page shows its numbers${unshown.length ? `, but not ${unshown.join(', ')}` : ''}`)
  const rulesErrors = errorsSince(fromRules)
  check(rulesErrors.length === 0, `the examples and rules make no console errors${rulesErrors.length ? `: ${rulesErrors.join(' | ')}` : ''}`)

  const errors = page.logs.filter(l => /^(error|exception)/.test(l))
  check(errors.length === 0, `no errors in the console${errors.length ? `: ${errors.join(' | ')}` : ''}`)
  console.log(`        pictures: ${['tile-desktop.png', 'tile-375.png', 'ribbon-desktop.png', 'ribbon-375.png', 'ride-start.png', 'ride-roll-strip.png', 'ride-bend.png', 'ride-overview.png', 'sphere-ride.png', 'sphere-pole.png', 'sphere-gap.png', 'sphere-flat.png', 'sphere-overview.png', 'wheel-375.png', 'wheel-closed-375.png', 'colour-blue.png'].map(picture).join(', ')}`)
} catch (why) {
  check(false, String(why?.message ?? why))
} finally {
  await page?.close()
  stopServer()
}
process.exit(results.every(r => r.ok) ? 0 : 1)
