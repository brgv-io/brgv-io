/* What the brgv command can do, as data: each function's arguments, whether it is safe to repeat, its default level
   and what it needs. `brgv capabilities --json` prints it as the garden's declaration (D-028), and swatch draws it
   (`./package.ts`). Nothing here reads a file, so it runs in a browser as well as in Node. */
import { z } from 'zod'
import { ROUND_NAME_MOST, RoundId } from '@brgv/api/rounds'
import { SOME_WORDS, WorldId } from '@brgv/world'
import cli from '../package.json' with { type: 'json' }

/** The packages the command works on, by short name. Only thread has components and demos so far. */
export const PACKAGES = ['thread'] as const
export type PackageName = (typeof PACKAGES)[number]

/** The packages `check` checks, by short name: thread; world, for the world versions shipped to brgv.io; and every
 * package whose role is app (D-054). A test holds the list to the roles the packages declare, so a new app cannot be
 * left out. */
export const CHECKED = ['thread', 'world', 'web', 'me', 'lab', 'control-center', 'server'] as const
export type CheckedName = (typeof CHECKED)[number]

/** Which lines the design rules read: those the branch changes since main, or all of them, for an audit. */
export const LINES = ['changed', 'all'] as const
export type Lines = (typeof LINES)[number]

/** A file name in thread's `ui/`: lower case words and dashes. */
export const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/
/** An item id: lower case words and dashes, in parts split by `/`. */
export const ID = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*$/
/** A prop's name, which a choice is named by. */
export const KEY = /^[a-z][a-zA-Z0-9]*$/
/** The most a demo file may hold, in bytes. */
export const MOST = 64 * 1024

/** Where in a world's record a value is: its parts' names and places, counted from 0, split by dots. */
export const RECORD_PATH = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/
/** Where a world's draft is, from the repository's top: git ignores the folder. */
export const DRAFTS = '.brgv/worlds'
/** Where the world commands save stills, from the repository's top. */
export const STILLS = '.brgv/stills'
/** The branch `world ship` opens a version's pull request from. */
export const shipBranch = (world: string, version: number | string) => `ship/${world}-v${version}`
/** The views `world still` draws: from the top, or one element at one of its stages. */
export const VIEWS = ['top', 'element'] as const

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
  readonly group: 'Read' | 'Write' | 'Check' | 'World'
  readonly description: string
  readonly args: Args
  /** The arguments a person may give as words, in order. */
  readonly words: readonly (keyof z.infer<Args> & string)[]
  /** The argument a person may give on stdin instead: as JSON, or as the text itself. */
  readonly stdin?: { readonly arg: keyof z.infer<Args> & string; readonly as: 'json' | 'text' }
  /** Flags a person may give instead of an argument. One with a `value` sets its argument to that value; one without
   * takes the word after it, as `--view top` does. */
  readonly flags?: Readonly<Record<string, { readonly arg: keyof z.infer<Args> & string; readonly value?: string; readonly says: string }>>
  readonly safeToRepeat: boolean
  /** Why calling it twice is harmless (D-022). */
  readonly repeat: string
  readonly level: Level
  readonly needs: Needs
  /** The files it may change, from the repository's top. */
  readonly writes: readonly string[]
  /** The functions of brgv.io's server it calls, by their names on its menu (`@brgv/api`): the server is where else it
   * reads and writes (W-010). */
  readonly calls?: readonly string[]
}

const fn = <Args extends z.ZodObject>(f: Fn<Args>) => f

/** A world, by its id. */
const world = () => WorldId.meta({ description: "The world, by its id on brgv.io's server, such as dunes." })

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
    description: `Checks a package: ${CHECKED.join(', ')}. First, every package of the workspace declares its role. For thread and the apps, the code keeps to the design system: thread's components where it has them, its colour, type, radius, spacing and motion tokens, no other UI kit or icon set; only on the lines the branch changes since main, unless lines is all. A line marked // brgv-allow: <reason> passes, and every mark is listed with a count. For thread, then: docs.json is what the code makes, every item keeps the item contract, every choice is a real prop of its component, every demo uses its choices and draws no pictures of them, the package's tests pass, and it typechecks. For world: every world version shipped to brgv.io keeps its shape and its place, names element versions the library carries, and has its still beside it; each is drawn again on the Mac's GPU, as brgv.io's still renderer drew its still, and must give the same picture (W-016); and the element versions that can be pruned are listed (W-021). Answers pass or fail, with a sentence for each problem that says what to use instead. It writes nothing.`,
    args: z.strictObject({
      package: z.enum(CHECKED, { error: `must be one of: ${CHECKED.join(', ')}.` }).meta({ description: 'The package to check, by its short name: thread, world, or an app.' }),
      lines: z.enum(LINES, { error: `must be one of: ${LINES.join(', ')}.` }).optional().meta({ description: 'Which lines the design rules read: changed (the default), those the branch changes since main; or all, for an audit. By hand, --all-lines.' }),
    }),
    words: ['package'],
    flags: { '--all-lines': { arg: 'lines', value: 'all', says: 'Hold every line to the design rules, not only those the branch changes: for an audit.' } },
    safeToRepeat: true,
    repeat: 'It writes nothing.',
    level: 'allowed',
    needs: { memoryMb: 2048, diskMb: 0, seconds: 60, checkout: true },
    writes: [],
  }),
  fn({
    name: 'world_open',
    command: ['world', 'open'],
    group: 'World',
    description: `Starts a draft of a world from one of its rounds on brgv.io's server: the newest, unless a round is given. The draft is ${DRAFTS}/<world>.json in the checkout, which git ignores, and it notes the round it started from (W-026). A world with no round yet starts from an empty record. It never replaces a draft with changes not saved as a round.`,
    args: z.strictObject({
      world: world(),
      round: RoundId.optional().meta({ description: 'The round to start from, by its id, as brgv.io\'s server lists them: the newest when it is not given.' }),
    }),
    words: ['world', 'round'],
    safeToRepeat: true,
    repeat: 'Opening the same round again writes the same draft, and a draft with changes not saved is never replaced.',
    level: 'allowed',
    needs: { memoryMb: 256, diskMb: 1, seconds: 10, checkout: true },
    writes: [`${DRAFTS}/<world>.json`],
    calls: ['rounds_list', 'rounds_show'],
  }),
  fn({
    name: 'world_set',
    command: ['world', 'set'],
    group: 'World',
    description: "Changes one value in a world's draft, by its path in the record, places counted from 0: a setting, such as terrain.0.settings.dunes.height, or any other part, such as terrain.2 for an element added at the end. By hand, the value is read as JSON when it can be (12, true, \"gold\"), and as text when not; given as JSON, it is taken as it is. The changed record is held to @brgv/world's check with motifs' library, and when it fails nothing is written and the answer is the check's sentences.",
    args: z.strictObject({
      world: world(),
      path: z.string({ error: 'must be a path in the record.' }).regex(RECORD_PATH, { error: 'must be a path in the record: names and places split by dots, such as terrain.0.settings.dunes.height.' })
        .meta({ description: 'Where the value goes in the record: names and places, counted from 0, split by dots, such as terrain.0.settings.dunes.height.' }),
      value: z.json({ error: 'must be a value: a number, words, true or false, a list or an object.' }).meta({ description: 'The new value. By hand it is a word, read as JSON when it can be: 12 is a number, "12" is text.' }),
    }),
    words: ['world', 'path', 'value'],
    safeToRepeat: true,
    repeat: 'The same value again changes nothing.',
    level: 'allowed',
    needs: { memoryMb: 256, diskMb: 1, seconds: 5, checkout: true },
    writes: [`${DRAFTS}/<world>.json`],
  }),
  fn({
    name: 'world_still',
    command: ['world', 'still'],
    group: 'World',
    description: `Draws a world's draft on brgv.io's server, with its one renderer, on the Mac mini's GPU (W-029): from the top, or one element at one of its stages. It saves the picture as a PNG in ${STILLS} and answers where, with what the renderer measured: triangles, how long the land took to build, and how long a frame takes. The same draft seen the same way is drawn once; after that the server answers with the same picture.`,
    args: z.strictObject({
      world: world(),
      view: z.enum(VIEWS, { error: `must be one of: ${VIEWS.join(', ')}.` }).optional().meta({ description: 'From where: top, the default, or element, one element at one of its stages. By hand, --view.' }),
      element: z.string({ error: 'must be an element\'s id or its place.' }).regex(/^([a-z0-9]+(-[a-z0-9]+)*|\d+)$/, { error: 'must be an element\'s id, such as dunes, or its place in Terrain, counted from 0.' }).optional()
        .meta({ description: 'For the element view: the element, by its id, such as dunes, or by its place in Terrain, counted from 0.' }),
      stage: z.string({ error: 'must be a stage\'s name.' }).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: 'must be a stage\'s name, such as crests.' }).optional()
        .meta({ description: 'For the element view: the stage it is drawn at, such as crests. By hand, --stage.' }),
    }).superRefine((args, ctx) => {
      if (args.view === 'element') {
        if (args.element === undefined) ctx.addIssue({ code: 'custom', path: ['element'], message: "must be given for the element view: the element's id, such as dunes, or its place, counted from 0." })
        if (args.stage === undefined) ctx.addIssue({ code: 'custom', path: ['stage'], message: 'must be given for the element view: the stage to draw it at, such as crests.' })
      } else {
        for (const key of ['element', 'stage'] as const) if (args[key] !== undefined) ctx.addIssue({ code: 'custom', path: [key], message: 'is for the element view only: give --view element too.' })
      }
    }),
    words: ['world', 'element'],
    flags: {
      '--view': { arg: 'view', says: 'From where: top, or element and the element after it.' },
      '--stage': { arg: 'stage', says: 'For the element view: the stage it is drawn at.' },
    },
    safeToRepeat: true,
    repeat: 'It only draws: the same draft seen the same way gives the same picture, which the server draws once.',
    level: 'allowed',
    needs: { memoryMb: 256, diskMb: 20, seconds: 90, checkout: true },
    writes: [`${STILLS}/<world>-<view>-<picture>.png`],
    calls: ['world_still'],
  }),
  fn({
    name: 'world_round_save',
    command: ['world', 'round', 'save'],
    group: 'World',
    description: `Saves a world's draft on brgv.io's server as a new round, under the caller's name (BRGV_CALLER, or Claude Code), from the round the draft started from. Its id is chosen and kept in the draft before it is sent, so a retry sends the same round and never makes two (W-032). Its name is the one given, or one made from what changed, such as "Dunes · Blobs". The server checks the record again; then the round's top-view still is drawn and saved in ${STILLS}, and the round is saved even when the still cannot be drawn yet. A draft with nothing changed since its round is not saved again.`,
    args: z.strictObject({
      world: world(),
      name: z.string({ error: 'must be words.' }).trim().min(1, { error: 'must not be empty.' }).max(ROUND_NAME_MOST, { error: `must be at most ${ROUND_NAME_MOST} characters.` }).regex(SOME_WORDS, { error: 'must not be empty.' }).optional()
        .meta({ description: 'The round\'s name: made from what changed when it is not given, such as "Dunes · Blobs".' }),
    }),
    words: ['world', 'name'],
    safeToRepeat: true,
    repeat: 'A retry sends the same id, and the server answers with the round it saved the first time; a draft saved already is not saved again.',
    level: 'allowed',
    needs: { memoryMb: 256, diskMb: 20, seconds: 90, checkout: true },
    writes: [`${DRAFTS}/<world>.json`, `${STILLS}/<world>-top-<picture>.png`],
    calls: ['rounds_save', 'world_still'],
  }),
  fn({
    name: 'world_ship',
    command: ['world', 'ship'],
    group: 'World',
    description: `Ships a world version Bhargav made in the lab to brgv.io, as a pull request he merges (W-011); it never merges. It reads the version from brgv.io's server, with its record, the world's name and description, and its top-view still as the server's renderer drew it. On a branch of its own (${shipBranch('<world>', '<N>')}), from main as origin has it now, in a temporary checkout, it writes them as packages/world/shipped/<world>/v<N>.json and v<N>.png, the only files the pull request changes, and runs brgv check world there. Then it pushes the branch, opens the pull request with gh, and tells the server the version is shipping, with the pull request's link. The checkout it is run from is not changed. Run again, it finds that branch's pull request: it opens none twice, tells the server what it was not told, and once the pull request has merged, marks the version shipped.`,
    args: z.strictObject({
      world: world(),
      version: z.coerce.number({ error: "must be the version's number, such as 1." }).int({ error: "must be the version's number, such as 1." }).min(1, { error: "must be the version's number, such as 1." })
        .meta({ description: "The world version's number, as the lab shows it: 1 for v1." }),
    }),
    words: ['world', 'version'],
    safeToRepeat: true,
    repeat: "It finds what an earlier run did by its branch's pull request: an open one is not opened again, the server is told what it was not, and a merged one marks the version shipped once its file is on main. Only a pull request from brgv.io's own repository into main counts, never one from a fork. A shipped version is left as it is.",
    level: 'ask first',
    needs: { memoryMb: 2048, diskMb: 400, seconds: 180, checkout: true },
    writes: ['packages/world/shipped/<world>/v<N>.json', 'packages/world/shipped/<world>/v<N>.png'],
    calls: ['versions_list', 'worlds_show', 'rounds_show', 'world_still', 'versions_shipping'],
  }),
] as const

export type FunctionName = (typeof FUNCTIONS)[number]['name']

/** The packages the design rules hold: thread and the apps. */
const DESIGNED = CHECKED.filter(name => name !== 'world')

/** What brgv check holds, in the order it checks them, and the packages each is for. */
export const CHECKS = [
  { name: 'roles', says: 'Every package of the workspace declares its role.', for: CHECKED },
  { name: 'design', says: "The code keeps to the design system: thread's components and tokens, nothing in their place.", for: DESIGNED },
  { name: 'docs', says: 'docs.json is what the code makes.', for: ['thread'] },
  { name: 'contract', says: 'Every item keeps the item contract.', for: ['thread'] },
  { name: 'props', says: 'Every choice is a real prop of its component.', for: ['thread'] },
  { name: 'demos', says: 'Every demo uses its choices, draws no pictures of them, and has no Playground beside them.', for: ['thread'] },
  { name: 'tests', says: "thread's tests pass.", for: ['thread'] },
  { name: 'typecheck', says: 'thread typechecks.', for: ['thread'] },
  { name: 'shipped', says: 'Every shipped world version keeps its shape and its place, names element versions the library carries, and has its still.', for: ['world'] },
  { name: 'pictures', says: "Every shipped world version draws its still again, on this Mac's GPU, as brgv.io's still renderer drew it.", for: ['world'] },
] as const satisfies readonly { name: string; says: string; for: readonly CheckedName[] }[]

export type CheckName = (typeof CHECKS)[number]['name']

/** The checks one package gets, in order. */
export const checksFor = (name: CheckedName) => CHECKS.filter(c => (c.for as readonly CheckedName[]).includes(name))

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
      calls: f.calls ?? [],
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

/** The line a person types at the repository's top: the arguments in order, as words and flags, and the one stdin
 * takes after `<`. A word not given stands as `<its name>`, unless it may be left out. */
export const byHand = (f: Fn, args: Given) => {
  const shape = f.args.shape as Record<string, z.ZodType>
  const flags = Object.entries(f.flags ?? {})
  const parts = Object.keys(shape).flatMap(key => {
    if ((f.words as readonly string[]).includes(key)) return args[key] !== undefined ? [args[key]] : shape[key]!.safeParse(undefined).success ? [] : [`<${key}>`]
    return flags.filter(([, flag]) => flag.arg === key && (flag.value === undefined ? args[key] !== undefined : args[key] === flag.value)).map(([name, flag]) => (flag.value === undefined ? `${name} ${args[key]}` : name))
  })
  return ['pnpm brgv', ...f.command, ...parts].join(' ') + (f.stdin ? ` < ${stdinFile(f, args)}` : '')
}

/** The line the gate runs (D-035): every argument in one JSON object. An argument not given, such as the choices,
 * stands as `<its name>`; one it may leave out, such as check's lines, is left out. */
export const byGate = (f: Fn, args: Given) => {
  const shape = f.args.shape as Record<string, z.ZodType>
  const object = Object.keys(shape).filter(key => args[key] !== undefined || !shape[key]!.safeParse(undefined).success).map(key => `"${key}":${args[key] === undefined ? `<${key}>` : JSON.stringify(args[key])}`)
  return `pnpm exec brgv ${f.command.join(' ')} --json '{${object.join(',')}}'`
}
