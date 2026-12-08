/* A command's page beside the wheel: the line a person types, what it does, its arguments, what it writes and needs,
   and the line the gate runs. All of it from the declaration, the one source the command, swatch and the gate read
   (D-055). */
import { CHECKS, argumentsOf, byGate, byHand, type Fn } from '../declaration.ts'
import { BRAND, Screen } from './screen.ts'

const text = BRAND.text ?? [255, 255, 255]
const muted = BRAND['text-muted'] ?? [196, 196, 196]
const line = BRAND.line ?? [117, 117, 117]
const blue = BRAND.blue ?? [61, 112, 255]

// The most lines the description takes: the page shows what the command is for, and `brgv capabilities` holds the
// whole of it.
const SAYS = 3
const TERM = 16

interface Prop {
  readonly description?: string
  readonly enum?: readonly string[]
  readonly type?: string
}

/** Draws `fn`'s page from (x, top), `width` across, down to `bottom`, with the arguments `given` so far in its line;
 * `focus` is the argument the wheel rests on. */
export function command(screen: Screen, fn: Fn, x: number, top: number, width: number, bottom: number, given: Readonly<Record<string, string | undefined>> = {}, focus?: string) {
  let y = top
  const put = (words: string, style: Parameters<Screen['text']>[3], at = x) => {
    if (y <= bottom) screen.text(at, y, words.slice(0, width - (at - x)), style)
    y++
  }

  screen.text(x, y, fn.command.join(' '), { fg: text, bold: true })
  screen.text(x + width - fn.group.length, y++, fn.group, { fg: line })
  y++
  for (const words of wrap(byHand(fn, given), width)) put(words, { fg: blue, bold: true })
  y++
  // Its first sentence, the one that says what it is for.
  const first = fn.description.match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? fn.description
  const says = wrap(first, width)
  for (const [i, words] of says.slice(0, SAYS).entries()) put(i === SAYS - 1 && says.length > SAYS ? `${words.slice(0, width - 2)} …` : words, { fg: muted })
  y++

  // Its arguments: how a person gives each one, its values when it has a list, and what it is.
  const schema = argumentsOf(fn) as { properties?: Record<string, Prop>; required?: string[] }
  const givenNow = given
  put('arguments', { fg: line })
  for (const [name, prop] of Object.entries(schema.properties ?? {})) {
    const how = fn.words.includes(name as never) ? 'word' : fn.stdin?.arg === name ? `stdin, ${fn.stdin.as}` : 'flag'
    const optional = schema.required?.includes(name) ? '' : ', optional'
    // Text given on stdin, such as the choices, is many lines: the page says how many, the confirm step shows them.
    const raw = givenNow[name]
    const value = raw !== undefined && fn.stdin?.arg === name ? `${raw.replace(/\n$/, '').split('\n').length} lines` : raw
    screen.text(x, y, name === focus ? '›' : ' ', { fg: blue })
    screen.text(x + 2, y, name, { fg: name === focus ? blue : text, bold: name === focus })
    put(value !== undefined ? value : prop.enum ? `${prop.enum.join(' | ')}${optional}` : `${how}${optional}`, { fg: value !== undefined ? text : muted, bold: value !== undefined }, x + 2 + TERM)
  }
  y++

  const facts: [string, string][] = [
    ['safe to repeat', fn.safeToRepeat ? 'yes' : 'no'],
    ['writes', fn.writes.length ? fn.writes.join(', ') : 'nothing'],
    ['level', fn.level],
    ['needs', `${fn.needs.memoryMb} MB, ${fn.needs.seconds} s${fn.needs.checkout ? ', a checkout' : ''}`],
  ]
  for (const [term, value] of facts) {
    const lines = wrap(value, width - TERM)
    screen.text(x, y, term, { fg: line })
    for (const words of lines) put(words, { fg: text }, x + TERM)
  }

  if (fn.name === 'check') {
    screen.text(x, y, 'checks', { fg: line })
    for (const words of wrap(CHECKS.map(c => c.name).join(', '), width - TERM)) put(words, { fg: text }, x + TERM)
  }

  // The gate's line, when there is room for all of it.
  const gate = wrap(byGate(fn, given), width - 2)
  if (y + 1 + gate.length > bottom) return
  y++
  put('the gate runs', { fg: line })
  for (const words of gate) put(words, { fg: muted }, x + 2)
}

export function wrap(words: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  // A word longer than a line, such as the gate's JSON, is broken where the line ends.
  const parts = words.split(/\s+/).flatMap(word => word.match(new RegExp(`.{1,${Math.max(1, width)}}`, 'g')) ?? [])
  for (const word of parts) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  if (line) lines.push(line)
  return lines
}
