/* brgv as an application: what a person sees when they type `brgv` alone in a terminal. thread's wheel menu in a
   terminal, one layer at a time: the wheel of the level you are in, its title with a way back, and beside it the
   entry it rests on, an item's page or what a level holds. Arguments, pipes and the gate never reach it; they get the
   commands as before. */
import { fieldsOf, type Package } from '@brgv/item'
import * as thread from '@brgv/thread'
import * as cli from '../package.ts'
import { BRAND, Screen, mix, type Style } from './screen.ts'
import { HOME, treeOf, type Node } from './tree.ts'
import { NOTCH, Wheel } from './wheel.ts'
import { logo, sizeAt, type LookName } from './logo.ts'

// How long a layer takes to arrive, how far it travels, in columns, and its echo steps. A level you go into arrives
// from the right, one you go back to from the left, its echoes trailing on that side.
const ARRIVE = 280
const TRAVEL = 6
const ECHOES = 3
// Rows between one entry of a wheel and the next: two, so a wheel between entries shows it, half a step at a time.
const ROW = 2
const GAP = ECHOES * 2 + 2
const LEFT = ECHOES * 2 + 2
const FRAME = 16
// Home: the logo's echoes come out from behind its front, a letter after another, left to right, then its lines.
const ECHO_OUT = 650
const ECHO_STAGGER = 110
const LINES_FROM = 650
const LINES_IN = 450
const HOME_MS = LINES_FROM + LINES_IN
const LINES = ['Product engineer', 'Thinking in systems; building with agents.']
// The rows above the wheel: the header, then the layer's title and what it holds.
const TITLE = 2
const TOP = 5
// How many entries show above the lens.
const ABOVE = 3

const blue = BRAND.blue ?? [61, 112, 255]
const text = BRAND.text ?? [255, 255, 255]
const muted = BRAND['text-muted'] ?? [196, 196, 196]
const line = BRAND.line ?? [117, 117, 117]
const ground = BRAND.ground ?? [0, 0, 0]
const raised = BRAND.raised ?? [20, 20, 20]
const quiet = mix(line, ground, 0.55)

interface Layer {
  /** The entry this layer is inside; none for the bar. */
  readonly title?: Node
  readonly entries: readonly Node[]
  readonly wheel: Wheel
  /** When it last came on screen, and from which side: 1 from the right, -1 from the left. */
  shown: number
  side: 1 | -1
}

const out = process.stdout
const now = () => performance.now()
const easeOut = (t: number) => 1 - (1 - t) ** 3

export function startApp(packages: readonly Package[] = [thread as unknown as Package, cli as unknown as Package]) {
  const bar = treeOf(packages)
  /** The way down from the bar: only the last layer shows. */
  const layers: Layer[] = [{ entries: bar, wheel: new Wheel(bar.length, 0, now()), shown: now(), side: 1 }]
  /** The entries from the bar down to the item chosen; empty while none is. */
  let selected: Node[] = []
  let last = now()
  let loop: ReturnType<typeof setInterval> | undefined
  /** The logo's look on home; Tab switches it. */
  let look: LookName = 'small'
  /** When home last came on screen, for its arrival; undefined while it is not on screen. */
  let homeFrom: number | undefined
  /** Where the wheel was drawn, for the mouse. */
  let column = { x: 0, width: 0 }

  const top = () => layers.at(-1)!
  const resting = (layer: Layer = top()) => layer.entries[layer.wheel.told]!
  const holdsMore = (node: Node) => node.children.length > 0 && node.id !== HOME
  const path = () => layers.slice(1).map(l => l.title!)

  /** Goes into the level of the entry the wheel rests on. */
  function into() {
    const node = resting()
    if (!holdsMore(node)) return false
    layers.push({ title: node, entries: node.children, wheel: new Wheel(node.children.length, 0, now()), shown: now(), side: 1 })
    return true
  }

  /** Goes back to the level before, which arrives from the left, resting where it was. */
  function back() {
    if (layers.length === 1) return
    layers.pop()
    top().shown = now()
    top().side = -1
  }

  /** Enter: goes into a level, or chooses an item. */
  function press() {
    const node = resting()
    if (node.item) selected = [...path(), node]
    else if (!into() && node.id === HOME) selected = []
  }

  function onKey(key: string) {
    if (key === 'q' || key === '\x03') return quit()
    const wheel = top().wheel
    if (key === '\x1b[A' || key === '\x1bOA' || key === 'k') wheel.step(-1)
    else if (key === '\x1b[B' || key === '\x1bOB' || key === 'j') wheel.step(1)
    else if (key === '\x1b[H' || key === '\x1b[1~') wheel.go(0)
    else if (key === '\x1b[F' || key === '\x1b[4~') wheel.go(wheel.count - 1)
    else if (key === '\x1b[C' || key === '\x1bOC' || key === 'l') into()
    else if (key === '\x1b[D' || key === '\x1bOD' || key === 'h' || key === '\x7f') back()
    else if (key === '\r') press()
    else if (key === '\t') look = look === 'main' ? 'small' : 'main'
    else if (key === '\x1b') {
      while (layers.length > 1) back()
    } else return
    run()
  }

  function onMouse(button: number, x: number, y: number, down: boolean) {
    // The title's arrow, or the title itself, goes back.
    if (button === 0 && down && y === TITLE && layers.length > 1 && x >= column.x - 2 && x < column.x + column.width) return back(), run()
    if (x < column.x - 2 || x >= column.x + column.width + 2) return
    const wheel = top().wheel
    if (button === 64 || button === 65) wheel.scroll(button === 64 ? -NOTCH : NOTCH, now())
    else if (button === 0 && down) {
      // A press on an entry turns the wheel to it; a press on the one in the lens opens it, as Enter does.
      const index = Math.round(wheel.at + (y - middle()) / ROW)
      if (index < 0 || index >= wheel.count) return
      if (index !== wheel.told) wheel.go(index)
      else press()
    } else return
    run()
  }

  // The lens sits near the title, with room for a few entries above it, rather than halfway down a tall screen.
  const middle = () => Math.min(Math.floor((out.rows - TOP - 3) / 2) + TOP, TOP + ABOVE * ROW)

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
    const layer = top()

    // The header: where you are, from the bar down.
    screen.text(2, 0, 'brgv', { fg: text, bold: true })
    let crumb = 7
    for (const [i, node] of path().entries()) {
      const words = `${i ? '› ' : ''}${node.name}`
      screen.text(crumb, 0, words, { fg: i === path().length - 1 ? muted : line })
      crumb += words.length + 1
    }

    const w = Math.max(16, Math.min(30, Math.max(...layer.entries.map(e => e.name.length)) + 5))
    const x = LEFT
    column = { x, width: w }
    const arrival = Math.min(1, (t - layer.shown) / ARRIVE)
    const from = x + Math.round(layer.side * TRAVEL * (1 - easeOut(arrival)))
    // Echoes: the lens's outline, trailing on the side the layer came from, in its colour; gone as it lands.
    for (let k = 1; k <= ECHOES; k++) {
      if (arrival >= k / (ECHOES + 1)) continue
      lens(screen, from + layer.side * k * 2, w, mid, { fg: blue })
    }
    title(screen, layer, from, width - from - 2)
    wheel(screen, layer, from, w, mid)

    const right = x + w + GAP
    const atHome = layers.length === 1 && resting().id === HOME
    if (!atHome) {
      homeFrom = undefined
      beside(screen, right, width - right - 2)
    } else {
      homeFrom ??= t
      home(screen, right, width - right - 2, t - homeFrom)
    }

    const keys = layers.length > 1 ? '↑↓ turn   → in   ← back   ⏎ open   esc top   q quit' : '↑↓ turn   → in   ⏎ open   q quit'
    screen.text(2, height - 1, atHome ? `${keys}   tab look: ${look}` : keys, { fg: quiet })
    out.write(screen.toString())
  }

  /** The layer's title, with its way back, and what it holds; the bar's is the garden. */
  function title(screen: Screen, layer: Layer, x: number, width: number) {
    if (!layer.title) {
      screen.text(x, TITLE, ' garden', { fg: muted, bold: true })
      return
    }
    screen.text(x - 2, TITLE, '‹', { fg: blue, bold: true })
    screen.text(x, TITLE, ` ${layer.title.name}`, { fg: text, bold: true })
    screen.text(x + 1, TITLE + 1, (layer.title.says ?? '').slice(0, width - 1), { fg: line })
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

  function wheel(screen: Screen, layer: Layer, x: number, width: number, mid: number) {
    const { wheel } = layer
    const bottom = screen.height - 3
    const depth = layers.length - 1
    layer.entries.forEach((entry, index) => {
      const y = mid + Math.round((index - wheel.at) * ROW)
      if (y < TOP || y > bottom) return
      const away = Math.abs(index - wheel.at)
      const inLens = away < 0.5
      // The way to the chosen item, in blue; the item itself, filled with it.
      const isPath = selected[depth] === entry && path().every((node, i) => selected[i] === node)
      const isItem = isPath && depth === selected.length - 1
      const fg = isPath ? blue : inLens ? text : mix(muted, quiet, Math.min(1, (away - 0.5) / 4))
      const name = entry.id === HOME ? '⌂ home' : entry.name
      const label = ` ${name}${holdsMore(entry) ? ' ›' : ''}`.slice(0, width)
      if (isItem) screen.fill(x, y, width, blue)
      screen.text(x, y, label, { fg: isItem ? text : fg, bold: inLens, bg: isItem ? blue : undefined })
    })
    lens(screen, x, width, mid, { fg: blue, bold: true })
  }

  /** Beside the wheel, the entry it rests on: an item's page, or what a level holds. */
  function beside(screen: Screen, x: number, width: number) {
    const node = resting()
    if (width < 20) return
    if (node.item) return page(screen, node, x, width)
    let y = TOP
    screen.text(x, y++, node.name, { fg: text, bold: true })
    for (const words of wrap(node.says ?? '', width)) screen.text(x, y++, words, { fg: muted })
    y++
    const room = screen.height - 3 - y
    node.children.slice(0, room).forEach((child, i) => {
      const more = i === room - 1 && node.children.length > room
      screen.text(x, y++, more ? `… ${node.children.length - i} more` : `${child.name}${holdsMore(child) ? ' ›' : ''}`, { fg: line })
    })
  }

  /** An item's page: what it is, where it sits, and its choices. */
  function page(screen: Screen, node: Node, x: number, width: number) {
    const { item } = node.item!
    let y = TOP
    for (let row = TOP - 1; row < screen.height - 2; row++) screen.fill(x - 2, row, width + 3, raised)
    screen.text(x, y++, item.name, { fg: text, bold: true })
    screen.text(x, y++, [item.kind, item.group].filter(Boolean).join(' › '), { fg: line })
    y++
    for (const words of wrap(item.says ?? '', width - 1)) screen.text(x, y++, words, { fg: muted })
    const fields = fieldsOf(item.controls)
    if (fields.length) {
      y++
      screen.text(x, y++, 'choices', { fg: line })
      for (const field of fields) {
        const value = field.type === 'number' ? String(field.default) : field.options.map(o => (o === field.default ? `[${o}]` : o)).join('  ')
        screen.text(x, y, field.title.slice(0, 14), { fg: muted })
        screen.text(x + 15, y++, value.slice(0, width - 16), { fg: text })
      }
    }
  }

  // ---- the loop: a frame every 16ms while anything moves, none while it is still

  function frame() {
    const t = now()
    const dt = t - last
    last = t
    top().wheel.tick(t, dt)
    draw()
    const arriving = t - top().shown < ARRIVE || (homeFrom !== undefined && t - homeFrom < HOME_MS)
    if (!arriving && !top().wheel.moving) {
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
    out.write('\x1b[?1006l\x1b[?1000l\x1b[?25h\x1b[?1049l')
    process.stdin.setRawMode(false)
    process.exit(0)
  }

  out.write('\x1b[?1049h\x1b[?25l\x1b[?1000h\x1b[?1006h')
  process.stdin.setRawMode(true)
  process.stdin.on('data', onInput)
  out.on('resize', run)
  process.on('SIGTERM', quit)
  run()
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
