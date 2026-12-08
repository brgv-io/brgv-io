/* brgv as an application: what a person sees when they type `brgv` alone in a terminal. A prototype of thread's wheel
   menu in a terminal: the bar, then a wheel per level, each resting with one entry in its lens, and the item it
   reaches shown beside them. Arguments, pipes and the gate never reach it; they get the commands as before. */
import { fieldsOf, type Package } from '@brgv/item'
import * as thread from '@brgv/thread'
import * as cli from '../package.ts'
import { BRAND, Screen, mix, type Style } from './screen.ts'
import { CARD, HOME, treeOf, type Node } from './tree.ts'
import { NOTCH, Wheel } from './wheel.ts'
import { logo, sizeAt, type LookName } from './logo.ts'

// Left alone this long, the menu moves on by itself, as the web menu does (ADVANCE in wheel-menu.tsx), in ms.
const ADVANCE = 2000
// How long a level takes to arrive from the left, how far it travels, in columns, and its echo steps.
const ARRIVE = 280
const TRAVEL = 6
const ECHOES = 3
// Rows between one entry of a wheel and the next: two, so a wheel between entries shows it, half a step at a time.
const ROW = 2
const BAR = 12
const GAP = ECHOES + 1
const FRAME = 16
const PAGE = 34
// Home: the logo's echoes come out from behind its front, a letter after another, left to right, then its lines.
const ECHO_OUT = 650
const ECHO_STAGGER = 110
const LINES_FROM = 650
const LINES_IN = 450
const HOME_MS = LINES_FROM + LINES_IN
const LINES = ['Product engineer', 'Thinking in systems; building with agents.']

const blue = BRAND.blue ?? [61, 112, 255]
const text = BRAND.text ?? [255, 255, 255]
const muted = BRAND['text-muted'] ?? [196, 196, 196]
const line = BRAND.line ?? [117, 117, 117]
const ground = BRAND.ground ?? [0, 0, 0]
const raised = BRAND.raised ?? [20, 20, 20]
const quiet = mix(line, ground, 0.55)

interface Layer {
  readonly entries: readonly Node[]
  readonly wheel: Wheel
}

const out = process.stdout
const now = () => performance.now()
const easeOut = (t: number) => 1 - (1 - t) ** 3

export function startApp(packages: readonly Package[] = [thread as unknown as Package, cli as unknown as Package]) {
  const bar = treeOf(packages)
  const layers: Layer[] = [{ entries: bar, wheel: new Wheel(bar.length, 0, now()) }]
  let current = 0
  /** The entries from the bar down to the item on the page; empty while none is. */
  let selected: Node[] = []
  let last = now()
  let loop: ReturnType<typeof setInterval> | undefined
  let advance: ReturnType<typeof setTimeout> | undefined
  /** The logo's look on home; Tab switches it. */
  let look: LookName = 'small'
  /** When home last came on screen, for its arrival; undefined while it is not on screen. */
  let homeFrom: number | undefined
  /** Where each layer's column was drawn, for the mouse. */
  let columns: { x: number; width: number }[] = []

  const resting = (i: number) => layers[i]!.entries[layers[i]!.wheel.told]!
  const holdsMore = (node: Node) => node.children.length > 0

  /** Opens the level of the entry layer `i` rests on, in place of the levels after it, or closes them. */
  function opened(i: number) {
    layers.length = i + 1
    const node = resting(i)
    if (node.id === HOME || !holdsMore(node)) return
    layers.push({ entries: node.children, wheel: new Wheel(node.children.length, 0, now()) })
  }

  function use() {
    clearTimeout(advance)
    advance = setTimeout(moveOn, ADVANCE)
    run()
  }

  /** Left alone, the deepest wheel turns from its card to its first entry, and an entry that holds more opens its level. */
  function moveOn() {
    const deepest = layers.length - 1
    const node = resting(deepest)
    if (node.id === CARD && layers[deepest]!.entries.length > 1) {
      layers[deepest]!.wheel.go(1)
      opened(deepest)
    } else if (holdsMore(node) && node.id !== HOME) opened(deepest)
    else return
    advance = setTimeout(moveOn, ADVANCE)
    run()
  }

  /** Goes to the item the wheels rest on, or opens the level of the entry in focus and moves into it. */
  function press() {
    const node = resting(current)
    if (node.item) selected = layers.slice(0, current + 1).map((_, i) => resting(i))
    else if (holdsMore(node) && node.id !== HOME) {
      if (layers.length === current + 1) opened(current)
      current++
    } else if (node.id === HOME) {
      selected = []
      layers.length = 1
    }
  }

  function onKey(key: string) {
    if (key === 'q' || key === '\x03') return quit()
    const wheel = layers[current]!.wheel
    if (key === '\x1b[A' || key === '\x1bOA' || key === 'k') {
      if (wheel.step(-1) !== undefined) opened(current)
    } else if (key === '\x1b[B' || key === '\x1bOB' || key === 'j') {
      if (wheel.step(1) !== undefined) opened(current)
    } else if (key === '\x1b[H' || key === '\x1b[1~') {
      wheel.go(0)
      opened(current)
    } else if (key === '\x1b[F' || key === '\x1b[4~') {
      wheel.go(wheel.count - 1)
      opened(current)
    } else if (key === '\x1b[C' || key === '\x1bOC' || key === 'l') {
      const node = resting(current)
      if (current + 1 < layers.length) current++
      else if (holdsMore(node) && node.id !== HOME) {
        opened(current)
        current++
      }
    } else if (key === '\x1b[D' || key === '\x1bOD' || key === 'h') current = Math.max(0, current - 1)
    else if (key === '\r') press()
    else if (key === '\t') look = look === 'main' ? 'small' : 'main'
    else if (key === '\x1b') {
      layers.length = 1
      current = 0
    } else return
    use()
  }

  function onMouse(button: number, x: number, y: number, down: boolean) {
    const at = columns.findIndex(c => x >= c.x - 1 && x < c.x + c.width + 1)
    if (at < 0) return
    if (button === 64 || button === 65) {
      current = at
      layers[at]!.wheel.scroll(button === 64 ? -NOTCH : NOTCH, now())
    } else if (button === 0 && down) {
      // A press on an entry turns the wheel to it, and opens it as Enter does.
      const wheel = layers[at]!.wheel
      const index = Math.round(wheel.at + (y - middle()) / ROW)
      if (index < 0 || index >= wheel.count) return
      current = at
      if (index !== wheel.told) {
        wheel.go(index)
        opened(at)
      } else press()
    } else return
    use()
  }

  const middle = () => Math.floor((out.rows - 2) / 2) + 1

  function onInput(data: Buffer) {
    let chunk = data.toString('utf8')
    const mouse = /\x1b\[<(\d+);(\d+);(\d+)([Mm])/g
    for (const m of chunk.matchAll(mouse)) onMouse(Number(m[1]), Number(m[2]) - 1, Number(m[3]) - 1, m[4] === 'M')
    chunk = chunk.replace(mouse, '')
    if (!chunk) return
    // A lone escape is the key; anything else is read one key at a time.
    if (chunk === '\x1b') return onKey(chunk)
    for (const key of chunk.match(/\x1b\[[\d;]*[A-Za-z~]|\x1bO[A-Z]|[\s\S]/g) ?? []) onKey(key)
  }

  // ---- drawing

  function draw() {
    const width = out.columns
    const height = out.rows
    const screen = new Screen(width, height)
    const mid = middle()
    const t = now()

    screen.text(2, 0, 'brgv', { fg: text, bold: true })
    screen.text(7, 0, 'garden', { fg: line })

    columns = []
    let x = 2
    layers.forEach((layer, i) => {
      const w = i === 0 ? BAR : Math.min(26, Math.max(...layer.entries.map(e => e.name.length)) + 4)
      const arrival = Math.min(1, (t - layer.wheel.born) / ARRIVE)
      const from = x + Math.round(-TRAVEL * (1 - easeOut(arrival)))
      columns.push({ x, width: w })
      // Echoes: the lens's outline, trailing on the left, the side it came from, in its colour; gone as it lands.
      for (let k = 1; k <= ECHOES; k++) {
        if (arrival >= k / (ECHOES + 1)) continue
        lens(screen, from - k * 2, w, mid, { fg: blue })
      }
      wheel(screen, layer, i, from, w, mid)
      x += w + GAP
    })

    // The page takes the room beside the wheels, and at least PAGE columns, over the levels if it must.
    const left = Math.min(x + 1, width - PAGE - 2)
    page(screen, left, width - left - 2)

    const atHome = layers.length === 1 && resting(0).id === HOME
    if (!atHome) homeFrom = undefined
    else {
      homeFrom ??= t
      home(screen, x + 2, width - x - 4, t - homeFrom)
    }

    const node = resting(current)
    const says = atHome ? '' : (node.says ?? '')
    screen.text(2, height - 2, says.slice(0, width - 4), { fg: muted })
    const keys = '↑↓ turn   ←→ levels   ⏎ open   esc close   q quit   or scroll'
    screen.text(2, height - 1, atHome ? `${keys}   tab look: ${look}` : keys, { fg: quiet })
    out.write(screen.toString())
  }

  /** Home: the logo, drawn live from the logo engine, and under it what brgv is. */
  function home(screen: Screen, x: number, width: number, since: number) {
    const room = screen.height - 4 - LINES.length - 2
    const rows = Math.min(14, room, ...[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].filter(r => sizeAt(r).cols <= width).slice(-1))
    if (rows < 4) return
    const echo = [0, 1, 2, 3].map(k => easeOut(Math.max(0, Math.min(1, (since - k * ECHO_STAGGER) / ECHO_OUT))))
    const drawn = logo(rows, echo, look)
    const cols = drawn[0]!.length
    const left = x + Math.floor((width - cols) / 2)
    const top = Math.max(2, Math.floor((screen.height - rows - LINES.length - 2) / 2))
    drawn.forEach((row, y) => row.forEach((cell, i) => cell && screen.text(left + i, top + y, cell.ch, { fg: cell.fg })))
    const lit = easeOut(Math.max(0, Math.min(1, (since - LINES_FROM) / LINES_IN)))
    LINES.forEach((words, i) => {
      const fg = mix(ground, i === 0 ? text : muted, lit)
      screen.text(left + 1, top + rows + 1 + i, words, { fg, bold: i === 0 })
    })
  }

  /** A lens: the outline the entry in a wheel's middle rests in. */
  function lens(screen: Screen, x: number, width: number, y: number, style: Style) {
    screen.text(x - 1, y, '▕', style)
    screen.text(x + width, y, '▏', style)
  }

  function wheel(screen: Screen, layer: Layer, i: number, x: number, width: number, mid: number) {
    const { wheel } = layer
    const top = 2
    const bottom = screen.height - 4
    const onPath = selected[i]
    layer.entries.forEach((entry, index) => {
      const y = mid + Math.round((index - wheel.at) * ROW)
      if (y < top || y > bottom) return
      const away = Math.abs(index - wheel.at)
      const inLens = away < 0.5
      const isPath = onPath === entry && selected.length > 0
      const isItem = isPath && i === selected.length - 1
      const fg = isPath ? blue : inLens ? text : mix(muted, quiet, Math.min(1, (away - 0.5) / 4))
      const name = entry.id === HOME ? '⌂ home' : entry.id === CARD ? entry.name.toUpperCase() : entry.name
      const more = holdsMore(entry) && entry.id !== CARD ? ' ›' : ''
      const label = ` ${name}${more}`.slice(0, width)
      if (isItem) screen.fill(x, y, width, blue)
      screen.text(x, y, label, { fg: isItem ? text : fg, bold: inLens || entry.id === CARD, bg: isItem ? blue : undefined })
    })
    // The lens: strong on the current layer, quiet on the others.
    lens(screen, x, width, mid, { fg: i === current ? blue : mix(blue, ground, 0.6), bold: i === current })
  }

  /** The item the wheels reached, beside them. */
  function page(screen: Screen, x: number, width: number) {
    const node = selected.at(-1)
    if (!node?.item || width < 20) return
    const { item } = node.item
    let y = 3
    for (let row = 2; row < screen.height - 3; row++) screen.fill(x - 1, row, width + 2, raised)
    screen.text(x + 1, y++, item.name, { fg: text, bold: true })
    screen.text(x + 1, y++, [item.kind, item.group].filter(Boolean).join(' › '), { fg: line })
    y++
    for (const words of wrap(item.says ?? '', width - 2)) screen.text(x + 1, y++, words, { fg: muted })
    const fields = fieldsOf(item.controls)
    if (fields.length) {
      y++
      screen.text(x + 1, y++, 'choices', { fg: line })
      for (const field of fields) {
        const value = field.type === 'number' ? String(field.default) : field.options.map(o => (o === field.default ? `[${o}]` : o)).join('  ')
        screen.text(x + 1, y, field.title.slice(0, 14), { fg: muted })
        screen.text(x + 16, y++, value.slice(0, width - 17), { fg: text })
      }
    }
  }

  // ---- the loop: a frame every 16ms while anything moves, none while it is still

  function frame() {
    const t = now()
    const dt = t - last
    last = t
    layers.forEach((layer, i) => {
      const rest = layer.wheel.tick(t, dt)
      if (rest !== undefined) opened(i)
    })
    draw()
    const arriving = layers.some(l => t - l.wheel.born < ARRIVE) || (homeFrom !== undefined && t - homeFrom < HOME_MS)
    if (!arriving && !layers.some(l => l.wheel.moving)) {
      clearInterval(loop)
      loop = undefined
    }
  }

  function run() {
    if (loop) return
    last = now()
    loop = setInterval(frame, FRAME)
    frame()
  }

  function quit() {
    clearInterval(loop)
    clearTimeout(advance)
    out.write('\x1b[?1006l\x1b[?1000l\x1b[?25h\x1b[?1049l')
    process.stdin.setRawMode(false)
    process.exit(0)
  }

  out.write('\x1b[?1049h\x1b[?25l\x1b[?1000h\x1b[?1006h')
  process.stdin.setRawMode(true)
  process.stdin.on('data', onInput)
  out.on('resize', run)
  process.on('SIGTERM', quit)
  use()
}

function wrap(words: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of words.split(/\s+/)) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  if (line) lines.push(line)
  return lines
}
