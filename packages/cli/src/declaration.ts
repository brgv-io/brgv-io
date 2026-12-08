/* What the brgv command can do, as data: each function's arguments, whether it is safe to repeat, its default level
   and what it needs. `brgv capabilities --json` prints it as the garden's declaration (D-028), and swatch draws it
   (`./package.ts`). Nothing here reads a file, so it runs in a browser as well as in Node. */
import { z } from 'zod'
import cli from '../package.json' with { type: 'json' }

/** The packages the command works on, by short name. Only thread has components and demos so far. */
export const PACKAGES = ['thread'] as const
export type PackageName = (typeof PACKAGES)[number]

/** A file name in thread's `ui/`: lower case words and dashes. */
export const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/
/** An item id: lower case words and dashes, in parts split by `/`. */
export const ID = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*$/
/** A prop's name, which a choice is named by. */
export const KEY = /^[a-z][a-zA-Z0-9]*$/
/** The most a demo file may hold, in bytes. */
export const MOST = 64 * 1024

const unique = (options: readonly string[]) => new Set(options).size === options.length

const pkg = z.enum(PACKAGES, { error: `must be one of: ${PACKAGES.join(', ')}.` }).meta({ description: 'The design system package, by its short name.' })
const component = z.string({ error: 'must be a component\'s file name.' }).regex(NAME, { error: 'must be lower case words and dashes, such as toggle or button-group.' })
  .meta({ description: "The component, by its file name in thread's ui folder, such as toggle or button-group." })
const title = z.string({ error: 'must be words.' }).trim().min(1, { error: 'must not be empty.' }).meta({ description: 'What a viewer shows the control by, such as "Size" or "Value (%)".' })
const says = z.string({ error: 'must be words.' }).trim().min(1, { error: 'must not be empty.' }).meta({ description: 'What the control does, in one or two sentences.' })
const number = (description: string) => z.number({ error: 'must be a number.' }).meta({ description })

/** One of a list, written with thread's `pick`: the first option is the default. */
export const Pick = z.strictObject({
  title,
  says,
  options: z.array(z.string().min(1, { error: 'must not be empty.' }), { error: 'must be a list of values.' })
    .min(2, { error: 'must offer at least two values.' })
    .refine(unique, { error: 'must not offer a value twice.' })
    .meta({ description: 'The values, in the order a viewer sees them. The first is the default.' }),
}).meta({ title: 'pick', description: "One of a list, written with thread's pick. The first option is the default." })

/** A number in a range with a step, written with thread's `range`. */
export const Range = z.strictObject({
  title,
  says,
  value: number('The default.'),
  min: number('The least it can be.'),
  max: number('The most it can be.'),
  step: z.number({ error: 'must be a number.' }).positive({ error: 'must be more than 0.' }).meta({ description: 'How far one step moves it.' }),
}).meta({ title: 'range', description: "A number in a range with a step, written with thread's range." })

export type PickChoice = z.infer<typeof Pick>
export type RangeChoice = z.infer<typeof Range>
export type Choice = PickChoice | RangeChoice
export type Choices = Record<string, Choice>

export const isRange = (choice: Choice): choice is RangeChoice => 'value' in choice

const choices = z.record(z.string().regex(KEY, { error: 'must be a prop\'s name, such as variant or size.' }), z.union([Pick, Range], { error: 'must be a pick ({ title, says, options }) or a range ({ title, says, value, min, max, step }).' }), {
  error: 'must be an object: each choice by its prop\'s name.',
}).meta({ description: 'By the prop each one sets: a pick ({ title, says, options }) or a range ({ title, says, value, min, max, step }). {} removes every choice.' })

/** What a function needs to run (D-031): memory, disk beyond the checkout, how long it is expected to take, and
 * whether it needs the task's checkout. Measured on Bhargav's Mac on 2026-12-08 (peak memory of the command and what
 * it starts; time taken) and given room for a slower container: item list and show 170 MB in under 1 s, item choices
 * 230 MB in under 1 s, demo write 540 MB in 2 s, check 1.1 GB in 7 s. The step log corrects them over time. */
export interface Needs {
  readonly memoryMb: number
  readonly diskMb: number
  readonly seconds: number
  readonly checkout: boolean
}

/** A permission level (D-013). */
export type Level = 'allowed' | 'ask first' | 'not possible'

export interface Fn<Args extends z.ZodObject = z.ZodObject> {
  /** Its name as a tool: letters, digits and _ only, as model providers ask. */
  readonly name: string
  /** The words that run it: `brgv item choices`. */
  readonly command: readonly string[]
  /** What kind of thing it does, which swatch lists it under. */
  readonly group: 'Read' | 'Write' | 'Check'
  readonly description: string
  readonly args: Args
  /** The arguments a person may give as words, in order. */
  readonly words: readonly (keyof z.infer<Args> & string)[]
  /** The argument a person may give on stdin instead: as JSON, or as the text itself. */
  readonly stdin?: { readonly arg: keyof z.infer<Args> & string; readonly as: 'json' | 'text' }
  readonly safeToRepeat: boolean
  /** Why calling it twice is harmless (D-022). */
  readonly repeat: string
  readonly level: Level
  readonly needs: Needs
  /** The files it may change, from the repository's top. */
  readonly writes: readonly string[]
}

const fn = <Args extends z.ZodObject>(f: Fn<Args>) => f

export const FUNCTIONS = [
  fn({
    name: 'item_list',
    command: ['item', 'list'],
    group: 'Read',
    description: "Lists a package's sections, each with what it holds there and its groups, then its items: each one's id, name, kind, group, and the names of the choices a viewer can change. Start here to find a component and see which already have choices.",
    args: z.strictObject({ package: pkg }),
    words: ['package'],
    safeToRepeat: true,
    repeat: 'It only reads.',
    level: 'allowed',
    needs: { memoryMb: 256, diskMb: 0, seconds: 2, checkout: true },
    writes: [],
  }),
  fn({
    name: 'item_show',
    command: ['item', 'show'],
    group: 'Read',
    description: "Shows one item: what it is, its choices now (in the form item choices takes), and its docs from docs.json: each part with its real props, their types, allowed values and defaults, and its examples. For a component it also gives its demo's whole code, which demo write replaces.",
    args: z.strictObject({ package: pkg, id: z.string({ error: 'must be an item id.' }).regex(ID, { error: 'must be an item id, such as component/toggle.' }).meta({ description: "The item's id, as item list gives it, such as component/toggle." }) }),
    words: ['package', 'id'],
    safeToRepeat: true,
    repeat: 'It only reads.',
    level: 'allowed',
    needs: { memoryMb: 256, diskMb: 0, seconds: 2, checkout: true },
    writes: [],
  }),
  fn({
    name: 'item_choices',
    command: ['item', 'choices'],
    group: 'Write',
    description: "Gives a thread component its choices: the variations a viewer changes with controls. Each choice is one real prop of the component, named as the prop: a list (pick, the first option is the default) or a number (range). It replaces every choice the component has, and {} removes them. It writes only the component's line in COMPONENTS (packages/thread/src/components.ts) and refuses a choice that is not a real prop. A choice it changes keeps the text of each value that stays, worked out (such as time('settle')) or not; each worked-out value it replaces is named in warnings. Then give the demo the choices with demo write.",
    args: z.strictObject({ package: pkg, component, choices }),
    words: ['package', 'component'],
    stdin: { arg: 'choices', as: 'json' },
    safeToRepeat: true,
    repeat: 'It writes the whole set of choices, so the same choices again change nothing; the file is replaced in one step.',
    level: 'allowed',
    needs: { memoryMb: 512, diskMb: 0, seconds: 5, checkout: true },
    writes: ['packages/thread/src/components.ts'],
  }),
  fn({
    name: 'demo_write',
    command: ['demo', 'write'],
    group: 'Write',
    description: "Replaces one thread component's demo (packages/thread/src/demos/<component>.tsx) with the content given, then remakes docs.json. The demo takes each of the component's choices as a prop and draws its specimens with them: no row of pictures for a value a choice controls. It keeps its default export. A component with choices has no Playground, because its choices are the live controls: the demo may not export one, and when it drops one, demo write takes its line out of PLAYGROUNDS (packages/thread/src/demos/index.ts). A component without choices keeps its Playground if it has one. It may import only React, thread's own dependencies and files in thread's src. It writes no other file, and in index.ts only that one line.",
    args: z.strictObject({
      package: pkg,
      component,
      content: z.string({ error: 'must be the demo file\'s text.' }).min(1, { error: 'must not be empty.' }).max(MOST, { error: `must be at most ${MOST} characters.` }).meta({ description: "The demo file's whole new text: TSX." }),
    }),
    words: ['package', 'component'],
    stdin: { arg: 'content', as: 'text' },
    safeToRepeat: true,
    repeat: 'The same content gives the same file and the same docs; each file is replaced in one step.',
    level: 'allowed',
    needs: { memoryMb: 1024, diskMb: 0, seconds: 10, checkout: true },
    writes: ['packages/thread/src/demos/<component>.tsx', 'packages/thread/src/demos/index.ts', 'packages/thread/src/docs.json'],
  }),
  fn({
    name: 'check',
    command: ['check'],
    group: 'Check',
    description: "Checks a package: docs.json is what the code makes, every item keeps the item contract, every choice is a real prop of its component, every demo uses its choices and draws no pictures of them, the package's tests pass, and it typechecks. Answers pass or fail, with a sentence for each problem. It writes nothing.",
    args: z.strictObject({ package: pkg }),
    words: ['package'],
    safeToRepeat: true,
    repeat: 'It writes nothing.',
    level: 'allowed',
    needs: { memoryMb: 2048, diskMb: 0, seconds: 60, checkout: true },
    writes: [],
  }),
] as const

export type FunctionName = (typeof FUNCTIONS)[number]['name']

/** What brgv check holds, in the order it checks them. */
export const CHECKS = [
  { name: 'docs', says: 'docs.json is what the code makes.' },
  { name: 'contract', says: 'Every item keeps the item contract.' },
  { name: 'props', says: 'Every choice is a real prop of its component.' },
  { name: 'demos', says: 'Every demo uses its choices, draws no pictures of them, and has no Playground beside them.' },
  { name: 'tests', says: "thread's tests pass." },
  { name: 'typecheck', says: 'thread typechecks.' },
] as const

/** The declaration (D-028): what `brgv capabilities --json` prints and the gate loads. Events: none yet (D-046). */
export function declaration() {
  return {
    garden: 'brgv',
    version: cli.version,
    call: "pnpm exec brgv <command> --json '<arguments>'",
    functions: FUNCTIONS.map(f => ({
      name: f.name,
      command: f.command,
      description: f.description,
      arguments: argumentsOf(f),
      safeToRepeat: f.safeToRepeat,
      level: f.level,
      needs: f.needs,
      writes: f.writes,
    })),
    events: [] as string[],
  }
}

export type Declaration = ReturnType<typeof declaration>

/** A function's arguments as JSON Schema. */
export const argumentsOf = (f: Fn) => z.toJSONSchema(f.args)

export const lineOf = (f: Fn) => `brgv ${f.command.join(' ')}`

type Given = Readonly<Record<string, string | undefined>>

/** The file a person's stdin comes from, as the lines below name it: choices.json, or the demo's own file name. */
const stdinFile = (f: Fn, args: Given) => (f.stdin?.as === 'json' ? `${f.stdin.arg}.json` : `${args.component ?? f.stdin?.arg}.tsx`)

/** The line a person types at the repository's top: the arguments as words, and the one stdin takes after `<`. An
 * argument not given stands as `<its name>`. */
export const byHand = (f: Fn, args: Given) =>
  ['pnpm brgv', ...f.command, ...f.words.map(word => args[word] ?? `<${word}>`)].join(' ') + (f.stdin ? ` < ${stdinFile(f, args)}` : '')

/** The line the gate runs (D-035): every argument in one JSON object. An argument not given, such as the choices,
 * stands as `<its name>`. */
export const byGate = (f: Fn, args: Given) => {
  const object = Object.keys(f.args.shape).map(key => `"${key}":${args[key] === undefined ? `<${key}>` : JSON.stringify(args[key])}`)
  return `pnpm exec brgv ${f.command.join(' ')} --json '{${object.join(',')}}'`
}
