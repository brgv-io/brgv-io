/* What the app has picked for each command's arguments, and its runs. A run is the command as a person runs it, in a
   process of its own (`node src/main.ts …`, not a terminal, so it answers in plain lines), so the app keeps moving
   while check takes its minute. */
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { argumentsOf, type Fn } from '../declaration.ts'
import { ROOT } from '../garden.ts'

const MAIN = fileURLToPath(new URL('../main.ts', import.meta.url))

export type Given = Record<string, string | undefined>

export interface Run {
  readonly started: number
  /** The exit code once it is done: 0 worked or passed, 1 refused or failed, 2 wrong arguments. */
  code?: number
  ended?: number
  lines: string[]
  /** How far down its answer is scrolled, in lines. */
  scroll: number
}

/** The values picked so far, by command: an argument with one value has it from the start. */
const picked = new Map<string, Given>()
const runs = new Map<string, Run>()

export function givenFor(fn: Fn): Given {
  let given = picked.get(fn.name)
  if (!given) {
    const schema = argumentsOf(fn) as { properties?: Record<string, { enum?: readonly string[] }> }
    given = Object.fromEntries(Object.entries(schema.properties ?? {}).flatMap(([arg, p]) => (p.enum?.length === 1 ? [[arg, p.enum[0]]] : [])))
    picked.set(fn.name, given)
  }
  return given
}

export const pick = (fn: Fn, arg: string, value: string) => void (givenFor(fn)[arg] = value)

/** The arguments a command still needs before it can run. */
export function missing(fn: Fn): string[] {
  const schema = argumentsOf(fn) as { required?: string[] }
  const given = givenFor(fn)
  return (schema.required ?? []).filter(arg => given[arg] === undefined)
}

export const runOf = (fn: Fn) => runs.get(fn.name)
export const running = () => [...runs.values()].some(r => r.code === undefined)

/** The words a person would type after `brgv`, from what is picked: the words in order, then the flags set, each
 * with its value when it takes one. */
function argv(fn: Fn): string[] {
  const given = givenFor(fn)
  const words = fn.words.map(word => given[word]!).filter(Boolean)
  const flags = Object.entries(fn.flags ?? {}).flatMap(([name, f]) => (f.value === undefined ? (given[f.arg] === undefined ? [] : [name, given[f.arg]!]) : given[f.arg] === f.value ? [name] : []))
  return [...fn.command, ...words, ...flags]
}

/** Runs the command with what is picked; `changed` is called as its answer comes in and when it ends. */
export function start(fn: Fn, changed: () => void) {
  if (runOf(fn)?.code === undefined && runOf(fn)) return
  const run: Run = { started: performance.now(), lines: [], scroll: 0 }
  runs.set(fn.name, run)
  // The text an argument takes on stdin, such as the choices, goes to the command's stdin, as `< choices.json` does.
  const text = fn.stdin ? givenFor(fn)[fn.stdin.arg] : undefined
  const child = spawn(process.execPath, [MAIN, ...argv(fn)], { cwd: ROOT, env: process.env, stdio: [text === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] })
  if (text !== undefined) child.stdin!.end(text)
  let said = ''
  const take = (chunk: Buffer) => {
    said += chunk.toString('utf8')
    run.lines = said.replace(/\n$/, '').split('\n')
    changed()
  }
  child.stdout!.on('data', take)
  child.stderr!.on('data', take)
  child.on('close', code => {
    run.code = code ?? 1
    run.ended = performance.now()
    changed()
  })
}

/** What a write command's text argument holds now, for the editor to start from and the change to be shown against:
 * the component's choices in the form item choices takes, or its demo's code. Read with item show, as a person would. */
export function now(fn: Fn, id: string): { text: string } | { problem: string } {
  const shown = spawnSync(process.execPath, [MAIN, 'item', 'show', 'thread', id, '--json'], { cwd: ROOT, encoding: 'utf8' })
  try {
    const answer = JSON.parse(shown.stdout) as { ok: boolean; choices?: unknown; demo?: { code: string }; problems?: string[] }
    if (!answer.ok) return { problem: answer.problems?.join(' ') ?? 'item show refused.' }
    if (fn.stdin?.as === 'json') return { text: `${JSON.stringify(answer.choices ?? {}, null, 2)}\n` }
    return { text: answer.demo?.code ?? '' }
  } catch {
    return { problem: `item show gave no answer: ${shown.stderr.trim()}` }
  }
}
