/* What the app has picked for each command's arguments, and its runs. A run is the command as a person runs it, in a
   process of its own (`node src/main.ts …`, not a terminal, so it answers in plain lines), so the app keeps moving
   while check takes its minute. */
import { spawn } from 'node:child_process'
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

/** The words a person would type after `brgv`, from what is picked: the words in order, then the flags set. */
function argv(fn: Fn): string[] {
  const given = givenFor(fn)
  const words = fn.words.map(word => given[word]!).filter(Boolean)
  const flags = Object.entries(fn.flags ?? {}).filter(([, f]) => given[f.arg] === f.value).map(([name]) => name)
  return [...fn.command, ...words, ...flags]
}

/** Runs the command with what is picked; `changed` is called as its answer comes in and when it ends. */
export function start(fn: Fn, changed: () => void) {
  if (runOf(fn)?.code === undefined && runOf(fn)) return
  const run: Run = { started: performance.now(), lines: [], scroll: 0 }
  runs.set(fn.name, run)
  const child = spawn(process.execPath, [MAIN, ...argv(fn)], { cwd: ROOT, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] })
  let text = ''
  const take = (chunk: Buffer) => {
    text += chunk.toString('utf8')
    run.lines = text.replace(/\n$/, '').split('\n')
    changed()
  }
  child.stdout.on('data', take)
  child.stderr.on('data', take)
  child.on('close', code => {
    run.code = code ?? 1
    run.ended = performance.now()
    changed()
  })
}
