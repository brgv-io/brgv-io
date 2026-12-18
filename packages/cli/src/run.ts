/* One run of the command: its words and flags in, an answer and an exit code out. A person gives the simple
   arguments as words and the big one on stdin; the gate gives them all as one JSON object after --json. Both are
   checked against the same schema, the one the declaration shows. */
import type { z } from 'zod'
import { sentencesOf } from '@brgv/world'
import { FUNCTIONS, declaration, lineOf, type Fn, type FunctionName } from './declaration.ts'
import { HANDLERS, type Answer } from './commands/index.ts'
import { gardenAt, type Garden } from './garden.ts'
import { textOf } from './text.ts'

/** 0 when it worked or the check passed; 1 when it refused or the check failed; 2 when the arguments are wrong. */
export type Code = 0 | 1 | 2

export interface Outcome {
  readonly code: Code
  readonly answer: Answer
  /** What to print: JSON when asked for, else lines for a person. */
  readonly out: string
}

export interface IO {
  /** stdin's whole text, or nothing when no one is writing to it. */
  readonly stdin: () => Promise<string | undefined>
  readonly garden?: Garden
}

type Parsed =
  | { readonly kind: 'help'; readonly json: boolean }
  | { readonly kind: 'capabilities'; readonly json: boolean }
  | { readonly kind: 'call'; readonly fn: Fn; readonly words: readonly string[]; readonly flags: Readonly<Record<string, string>>; readonly object?: Record<string, unknown>; readonly json: boolean }
  | { readonly kind: 'wrong'; readonly problems: readonly string[]; readonly json: boolean }

/** The flags that take the word after them, such as --view top, with what each says. */
const VALUED = new Map(FUNCTIONS.flatMap(f => Object.entries((f as Fn).flags ?? {}).filter(([, flag]) => flag.value === undefined).map(([name, flag]) => [name, flag.says])))

export function parse(argv: readonly string[]): Parsed {
  let json = false
  let object: Record<string, unknown> | undefined
  const rest: string[] = []
  const given: [string, string | undefined][] = []
  for (let i = 0; i < argv.length; i++) {
    const word = argv[i]
    if (word === '--json') {
      json = true
      const next = argv[i + 1]
      if (next?.trimStart().startsWith('{')) {
        i++
        try {
          object = JSON.parse(next)
        } catch (error) {
          return { kind: 'wrong', json, problems: [`The arguments after --json are not JSON: ${(error as Error).message}.`] }
        }
      }
    } else if (word === '--help' || word === '-h') return { kind: 'help', json }
    else if (VALUED.has(word)) {
      const value = argv[i + 1]
      if (value === undefined || value.startsWith('--')) return { kind: 'wrong', json, problems: [`${word} needs a word after it. ${VALUED.get(word)}`] }
      given.push([word, value])
      i++
    } else if (word.startsWith('-') && word.length > 1 && !Number.isFinite(Number(word))) given.push([word, undefined])
    else rest.push(word)
  }
  const noFlag = (flag: string, fn?: Fn) => ({ kind: 'wrong' as const, json, problems: [`${fn ? lineOf(fn) : 'brgv'} has no flag ${flag}: it takes ${[...Object.keys(fn?.flags ?? {}), '--json'].join(', ')} and --help.`] })
  if (rest.length === 0) return given.length ? noFlag(given[0]![0]) : { kind: 'help', json }
  if (rest[0] === 'capabilities') {
    if (given.length) return noFlag(given[0]![0])
    if (rest.length > 1 || object) return { kind: 'wrong', json, problems: ['brgv capabilities takes no arguments.'] }
    return { kind: 'capabilities', json }
  }
  const fn = FUNCTIONS.find(f => f.command.every((word, i) => rest[i] === word)) as Fn | undefined
  if (!fn) return { kind: 'wrong', json, problems: [`brgv has no command "${rest.join(' ')}". Its commands: capabilities, ${FUNCTIONS.map(f => f.command.join(' ')).join(', ')}.`] }
  const words = rest.slice(fn.command.length)
  if (words.length > fn.words.length) return { kind: 'wrong', json, problems: [`${lineOf(fn)} takes ${fn.words.length === 1 ? 'one word' : `${fn.words.length} words`} (${fn.words.join(', ')}), not ${words.length}.`] }
  const flags: Record<string, string> = {}
  for (const [flag, value] of given) {
    const known = fn.flags?.[flag]
    if (!known) return noFlag(flag, fn)
    flags[known.arg] = known.value ?? value!
  }
  if (object && (words.length > 0 || given.length > 0)) return { kind: 'wrong', json, problems: ['Give the arguments as words and flags or as one JSON object after --json, not both.'] }
  return { kind: 'call', fn, words, flags, object, json }
}

export async function run(argv: readonly string[], io: IO): Promise<Outcome> {
  const parsed = parse(argv)
  const done = (code: Code, answer: Answer, name?: string): Outcome => ({ code, answer, out: parsed.json ? JSON.stringify(answer, null, 2) : textOf(answer, name) })
  if (parsed.kind === 'help') return done(0, { ok: true, help: HELP }, 'help')
  if (parsed.kind === 'wrong') return done(2, { ok: false, problems: [...parsed.problems] })
  if (parsed.kind === 'capabilities') return done(0, { ok: true, ...declaration() }, 'capabilities')
  const { fn } = parsed
  const args: Record<string, unknown> = parsed.object ? { ...parsed.object } : { ...Object.fromEntries(parsed.words.map((word, i) => [fn.words[i], word])), ...parsed.flags }
  if (fn.stdin && args[fn.stdin.arg] === undefined) {
    const text = await io.stdin()
    if (text !== undefined && text.trim() !== '') {
      if (fn.stdin.as === 'text') args[fn.stdin.arg] = text
      else {
        try {
          args[fn.stdin.arg] = JSON.parse(text)
        } catch (error) {
          return done(2, { ok: false, problems: [`The ${fn.stdin.arg} on stdin are not JSON: ${(error as Error).message}.`] })
        }
      }
    }
  }
  const wrong = argumentProblems(fn, args)
  if (wrong.length) return done(2, { ok: false, problems: wrong })
  const handle = HANDLERS[fn.name as FunctionName] as (args: unknown, garden: Garden, given: { readonly byHand: boolean }) => Promise<Answer>
  const answer = await handle(fn.args.parse(args), io.garden ?? gardenAt(), { byHand: !parsed.object })
  return done(answer.ok ? 0 : 1, answer, fn.name)
}

/** What is wrong with the arguments, in sentences. */
export function argumentProblems(fn: Fn, args: Record<string, unknown>): string[] {
  const shape = fn.args.shape as Record<string, z.ZodType>
  const missing = Object.keys(shape).filter(key => args[key] === undefined && !shape[key].safeParse(undefined).success)
  if (missing.length) {
    const how = fn.stdin && missing.includes(fn.stdin.arg) ? ` Give the ${fn.stdin.arg} on stdin, or every argument as JSON after --json.` : ''
    return [`${lineOf(fn)} needs ${missing.map(key => `"${key}"`).join(' and ')}.${how}`]
  }
  const result = fn.args.safeParse(args)
  if (result.success) return []
  return result.error.issues.flatMap(issue => {
    if (issue.code === 'unrecognized_keys') return [`${lineOf(fn)} takes no argument ${issue.keys.map(key => `"${[...issue.path, key].join('.')}"`).join(' or ')}.`]
    if (SAID.test(issue.message)) return [`The argument "${issue.path.join('.')}" ${issue.message}`]
    // A schema the server's menu shares says its faults in Zod's own words: they are put as the server puts them.
    return sentencesOf({ issues: [issue] } as z.ZodError, args, { whole: `${lineOf(fn)}'s arguments`, part: path => `The argument "${path}"`, unknown: path => `${lineOf(fn)} takes no argument "${path}".` })
  })
}

/** A fault a schema says in its own sentence, which reads on after the argument's name. */
const SAID = /^(must|may|needs|is|has) /

const optional = (f: Fn, arg: string) => (f.args.shape as Record<string, z.ZodType>)[arg]!.safeParse(undefined).success
const usage = (f: Fn) => [
  ...f.command,
  ...f.words.map(w => (optional(f, w) ? `[<${w}>]` : `<${w}>`)),
  ...Object.entries(f.flags ?? {}).map(([name, flag]) => (flag.value === undefined ? `[${name} <${flag.arg}>]` : `[${name}]`)),
  ...(f.stdin ? [`< ${f.stdin.arg}${f.stdin.as === 'json' ? '.json' : '.tsx'}`] : []),
].join(' ')

const HELP = [
  "brgv: the garden's door, for a person and for Hyperbase's gate. Every command answers in JSON with --json.",
  '',
  '  brgv capabilities',
  '      What the command can do: the declaration the gate loads.',
  ...FUNCTIONS.flatMap(f => [`  brgv ${usage(f)}`, `      ${f.description.split(/(?<=\.) /)[0]}`]),
  '',
  'The gate gives every argument as one JSON object:',
  '  brgv item show --json \'{"package":"thread","id":"component/toggle"}\'',
].join('\n')
