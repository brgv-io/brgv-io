/* brgv as an application: what a person sees when they type `brgv` alone in a terminal. Its home, the logo, and what
   the command provides: thread's wheel menu, one layer at a time, turning through the commands, and beside it the
   page of the one it rests on. It shows the command and nothing else: the garden is swatch's to show, and the work
   agents do on it is Hyperbase's. Arguments, pipes and the gate never reach it; they get the commands as before. */
import { BRAND, Screen, mix, type Style } from './screen.ts'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { HOME, RUN, idOfComponent, treeOf, type Node } from './tree.ts'
import { changes, diff, type Line } from './diff.ts'
import { givenFor, missing, now as nowText, pick, runOf, running, start, type Run } from './runs.ts'
import { NOTCH, Wheel } from './wheel.ts'
import { logo, sizeAt, type LookName } from './logo.ts'
import { command } from './command.ts'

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

export function startApp() {
  const bar = treeOf()
  /** The way down from the bar: only the last layer shows. */
  const layers: Layer[] = [{ entries: bar, wheel: new Wheel(bar.length, 0, now()), shown: now(), side: 1 }]
  let last = now()
  let loop: ReturnType<typeof setInterval> | undefined
  /** The logo's look on home; Tab switches it. */
  let look: LookName = 'small'
  /** When home last came on screen, for its arrival; undefined while it is not on screen. */
  let homeFrom: number | undefined
  /** A write command waiting for Enter to confirm it, with the change it will make. */
  let confirming: { fn: NonNullable<Node['fn']>; lines: Line[]; problem?: string } | undefined
  /** A short note beside the wheel, such as why the editor did not open; gone at the next key. */
  let note: string | undefined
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

  /** Enter, or a press on the entry in the lens: picks a value and goes back, runs a command whose arguments are all
   * given, or goes into a level. */
  function press() {
    const node = resting()
    if (node.fn && node.arg && node.value !== undefined) {
      pick(node.fn, node.arg, node.value)
      // Back to the command, from however deep the value was: an id sits under its section and group.
      while (layers.length > 1 && top().title?.arg) back()
    } else if (node.fn && node.edit) edit(node)
    else if (node.fn && node.id === RUN) {
      if (missing(node.fn).length) return
      // A command that writes shows its change first, and runs on a second Enter.
      if (node.fn.group === 'Write' && confirming?.fn !== node.fn) return confirm(node.fn)
      confirming = undefined
      start(node.fn, run)
    } else into()
  }

  /** What the text argument of a write command holds now in the garden: the component's choices or its demo. */
  function current(fn: NonNullable<Node['fn']>) {
    const component = givenFor(fn).component
    const id = component && idOfComponent(component)
    if (!id) return { problem: 'Pick a component first: its choices or demo are what the editor starts from.' }
    return nowText(fn, id)
  }

  /** Opens the person's editor on the argument's text: what it was given last, or what the garden holds now. The app
   * steps aside for it, as a pager does, and comes back when the editor closes. */
  function edit(node: Node) {
    const fn = node.fn!
    const arg = node.arg!
    const from = givenFor(fn)[arg] !== undefined ? { text: givenFor(fn)[arg]! } : current(fn)
    if ('problem' in from) return void (note = from.problem)
    const file = join(tmpdir(), `brgv-${givenFor(fn).component}-${arg}.${node.edit === 'json' ? 'json' : 'tsx'}`)
    writeFileSync(file, from.text)
    const editor = process.env.VISUAL || process.env.EDITOR || 'nano'
    suspend()
    const done = spawnSync(`${editor} "${file}"`, { shell: true, stdio: 'inherit' })
    resume()
    if (done.status !== 0) return void (note = `${editor} closed with an error; nothing was taken from it.`)
    const text = readFileSync(file, 'utf8')
    if (node.edit === 'json') {
      try {
        JSON.parse(text)
      } catch (error) {
        note = `That is not JSON yet: ${(error as Error).message}. Enter opens it again.`
      }
    }
    pick(fn, arg, text)
  }

  /** Works out the change a write command will make, against what the garden holds now. */
  function confirm(fn: NonNullable<Node['fn']>) {
    const before = current(fn)
    const after = givenFor(fn)[fn.stdin!.arg] ?? ''
    confirming = 'problem' in before ? { fn, lines: [], problem: before.problem } : { fn, lines: diff(before.text, after) }
  }

  /** Hands the terminal to another program, and takes it back. */
  function suspend() {
    process.stdin.off('data', onInput)
    process.stdin.setRawMode(false)
    process.stdin.pause()
    out.write('\x1b[?1006l\x1b[?1000l\x1b[?25h\x1b[?1049l')
  }
  function resume() {
    out.write('\x1b[?1049h\x1b[?25l\x1b[?1000h\x1b[?1006h')
    process.stdin.setRawMode(true)
    process.stdin.resume()
    process.stdin.on('data', onInput)
  }

  /** Scrolls a run's answer by `by` lines. */
  function scrollBy(by: number) {
    const node = resting()
    const shown = node.id === RUN && node.fn ? runOf(node.fn) : undefined
    if (shown) shown.scroll = Math.max(0, Math.min(shown.lines.length - 1, shown.scroll + by))
  }

  function onKey(key: string) {
    if (key === 'q' || key === '\x03') return quit()
    note = undefined
    // Any key but Enter steps back from a write waiting to be confirmed.
    if (key !== '\r') confirming = undefined
    const wheel = top().wheel
    if (key === '\x1b[A' || key === '\x1bOA' || key === 'k') wheel.step(-1)
    else if (key === '\x1b[B' || key === '\x1bOB' || key === 'j') wheel.step(1)
    else if (key === '\x1b[H' || key === '\x1b[1~') wheel.go(0)
    else if (key === '\x1b[F' || key === '\x1b[4~') wheel.go(wheel.count - 1)
    else if (key === '\x1b[C' || key === '\x1bOC' || key === 'l') into()
    else if (key === '\x1b[D' || key === '\x1bOD' || key === 'h' || key === '\x7f') back()
    else if (key === '\r') press()
    else if (key === '\t') look = look === 'main' ? 'small' : 'main'
    else if (key === '\x1b[6~' || key === ' ') scrollBy(out.rows - TOP - 6)
    else if (key === '\x1b[5~') scrollBy(-(out.rows - TOP - 6))
    else if (key === '\x1b') {
      while (layers.length > 1) back()
    } else return
    run()
  }

  function onMouse(button: number, x: number, y: number, down: boolean) {
    // The title's arrow, or the title itself, goes back.
    if (button === 0 && down && y === TITLE && layers.length > 1 && x >= column.x - 2 && x < column.x + column.width) return back(), run()
    // The mouse wheel beside the wheel scrolls a run's answer.
    if (x >= column.x + column.width + 2 && (button === 64 || button === 65)) return scrollBy(button === 64 ? -3 : 3), run()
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

    const w = Math.max(16, Math.min(30, Math.max(...layer.entries.map(e => labelOf(e).length)) + 5))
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

    const keys = layers.length > 1 ? '↑↓ turn   → in   ← back   ⏎ pick or run   esc top   q quit' : '↑↓ turn   → in   q quit   or scroll'
    screen.text(2, height - 1, atHome ? `${keys}   tab look: ${look}` : keys, { fg: quiet })
    out.write(screen.toString())
  }

  /** The layer's title, with its way back, and what it holds; the bar's is the command's. */
  function title(screen: Screen, layer: Layer, x: number, width: number) {
    if (!layer.title) {
      screen.text(x, TITLE, ' the brgv command', { fg: muted, bold: true })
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
    layer.entries.forEach((entry, index) => {
      const y = mid + Math.round((index - wheel.at) * ROW)
      if (y < TOP || y > bottom) return
      const away = Math.abs(index - wheel.at)
      const inLens = away < 0.5
      const far = Math.min(1, (away - 0.5) / 4)
      // An argument the app cannot fill yet, and a command that cannot run yet, are quiet; a picked value is blue.
      const idle = entry.later || (entry.id === RUN && !!entry.fn && missing(entry.fn).length > 0)
      const chosen = entry.value !== undefined && entry.fn && givenFor(entry.fn)[entry.arg!] === entry.value
      const fg = chosen ? blue : idle ? mix(quiet, ground, 0.2) : inLens ? text : mix(muted, quiet, far)
      const label = ` ${labelOf(entry)}${holdsMore(entry) ? ' ›' : ''}`.slice(0, width)
      screen.text(x, y, label, { fg, bold: inLens })
    })
    lens(screen, x, width, mid, { fg: blue, bold: true })
  }

  /** What an entry shows on the wheel: an argument, the value picked for it. */
  function labelOf(entry: Node) {
    if (entry.id === HOME) return '⌂ home'
    if (!entry.argument || !entry.fn) return entry.name
    if (entry.later) return `${entry.name}  soon`
    if (entry.edit) {
      const text = givenFor(entry.fn)[entry.arg!]
      return `${entry.name}  ${text === undefined ? 'edit ⏎' : `${text.replace(/\n$/, '').split('\n').length} lines`}`
    }
    return `${entry.name}  ${givenFor(entry.fn)[entry.arg!] ?? '—'}`
  }

  /** Beside the wheel: the page of the command it rests on, its line as picked so far (with the value the wheel rests
   * on, while picking one); or, on its run entry, its run. */
  function beside(screen: Screen, x: number, width: number) {
    const node = resting()
    if (note) screen.text(x, screen.height - 3, note.slice(0, width), { fg: BRAND.red ?? text })
    if (!node.fn || width < 30) return
    if (node.id === RUN && confirming?.fn === node.fn) return change(screen, node.fn, x, width)
    const shown = node.id === RUN ? runOf(node.fn) : undefined
    if (shown) return answer(screen, node.fn, shown, x, width)
    const given = { ...givenFor(node.fn), ...(node.arg && node.value !== undefined ? { [node.arg]: node.value } : {}) }
    command(screen, node.fn, x, TOP, width, screen.height - 3, given, node.arg)
    if (node.id === RUN) {
      const needs = missing(node.fn)
      screen.text(x, screen.height - 3, needs.length ? `needs ${needs.join(', ')} first` : '⏎ run', { fg: needs.length ? line : blue, bold: !needs.length })
    }
  }

  /** A write waiting to be confirmed: the line it runs, the files it writes, and the change, line by line. */
  function change(screen: Screen, fn: NonNullable<Node['fn']>, x: number, width: number) {
    const { lines, problem } = confirming!
    const given = givenFor(fn)
    let y = TOP
    screen.text(x, y++, `${fn.command.join(' ')} ${given.component ?? ''}: what it will write`, { fg: text, bold: true })
    screen.text(x, y++, fn.writes.join(', ').replace('<component>', given.component ?? '<component>').slice(0, width), { fg: line })
    y++
    if (problem) return void screen.text(x, y, problem.slice(0, width), { fg: BRAND.red ?? text })
    const text0 = given[fn.stdin!.arg]?.trim()
    if (fn.name === 'item_choices' && text0 === '{}') screen.text(x, y++, `This removes every choice ${given.component} has.`, { fg: BRAND.red ?? text, bold: true })
    if (!changes(lines)) screen.text(x, y++, 'No change: the same text again changes nothing.', { fg: muted })
    y++
    const room = screen.height - 4 - y
    const style = { gone: { fg: BRAND.red ?? text }, new: { fg: BRAND.green ?? text }, same: { fg: line }, skip: { fg: quiet } } as const
    const mark = { gone: '- ', new: '+ ', same: '  ', skip: '  ' } as const
    for (const l of lines.slice(0, room)) screen.text(x, y++, `${mark[l.kind]}${l.kind === 'skip' ? `… ${l.text}` : l.text}`.slice(0, width), style[l.kind])
    if (lines.length > room) screen.text(x, y++, `… ${lines.length - room} more lines of change`, { fg: quiet })
    screen.text(x, screen.height - 3, '⏎ write it   any other key: not now', { fg: blue, bold: true })
  }

  /** A run: its line, how it went or how long it has run, then its answer, scrolled. */
  function answer(screen: Screen, fn: NonNullable<Node['fn']>, shown: Run, x: number, width: number) {
    let y = TOP
    screen.text(x, y++, fn.command.join(' '), { fg: text, bold: true })
    y++
    const seconds = (((shown.ended ?? now()) - shown.started) / 1000).toFixed(1)
    const how = shown.code === undefined ? `running  ${seconds} s` : shown.code === 0 ? `✓ done in ${seconds} s` : `✗ exit ${shown.code} after ${seconds} s`
    const colour = shown.code === undefined ? blue : shown.code === 0 ? (BRAND.green ?? text) : (BRAND.red ?? text)
    screen.text(x, y++, how, { fg: colour, bold: true })
    if (shown.code !== undefined) screen.text(x + width - 9, y - 1, '⏎ again', { fg: line })
    y++
    const room = screen.height - 3 - y
    shown.lines.slice(shown.scroll, shown.scroll + room).forEach(words => screen.text(x, y++, words.slice(0, width), { fg: muted }))
    if (shown.lines.length > shown.scroll + room) screen.text(x, screen.height - 3, `↓ ${shown.lines.length - shown.scroll - room} more lines: space or scroll`, { fg: line })
  }

  // ---- the loop: a frame every 16ms while anything moves, none while it is still

  function frame() {
    const t = now()
    const dt = t - last
    last = t
    top().wheel.tick(t, dt)
    draw()
    const arriving = running() || t - top().shown < ARRIVE || (homeFrom !== undefined && t - homeFrom < HOME_MS)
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

