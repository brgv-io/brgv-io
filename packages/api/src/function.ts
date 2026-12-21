/* What every function on the menu says about itself (W-026): its arguments and its answer as Zod, whether it is safe
   to repeat, what it writes, and who may call it. Until logins exist the network is the lock and a caller names
   itself with a label, which is not a proof (W-031). Nothing here reads a file or opens a connection, so it runs in a
   browser as well as in Node. */
import { z } from 'zod'
import { SOME_WORDS, sentencesOf } from '@brgv/world'

/** The server's modules, one file of the menu each. */
export const MODULES = {
  worlds: 'Worlds and their Briefs.',
  references: "A Brief's reference pictures.",
  rounds: 'Rounds: every saved try at a world.',
  versions: 'World versions: rounds promoted, numbered, and shipped to git.',
  library: 'The element versions the server knows.',
  elements: 'Elements: registered by an agent and shown live as it builds them, then made when Bhargav approves a build.',
  plans: "A world's plan: registered by an agent from what Bhargav said, and approved by him.",
  stills: 'Pictures of a world, drawn for whoever asks.',
  pictures: 'The pictures the server keeps: references and stills.',
  status: 'Whether the server is well.',
} as const
export type Module = keyof typeof MODULES

/** Who may call a function. The owner is Bhargav, in the lab; an agent is anyone else, through `brgv world`,
 * `brgv element` and, later, MCP. Agents read, ask for stills, make a world (W-049), save a round, ship a version Bhargav
 * made (W-031), register and build an element in progress (W-036), and register a plan (W-044). Approving is his. */
export const CALLERS = {
  owner: 'Bhargav, in the lab.',
  agent: 'An agent, through brgv world and, later, MCP.',
} as const
export type Caller = keyof typeof CALLERS

/** The label the owner calls with. Every other label is an agent's own name, such as "Claude Code". */
export const OWNER = 'Bhargav'

/** Where a call carries its caller's label: this HTTP header. */
export const CALLER_HEADER = 'x-brgv-caller'

/** A caller's label: the name it gives itself. A round's "who saved it" is this, as given. */
export const Label = z.string().trim().min(1).max(64).regex(SOME_WORDS, { error: 'must not be empty.' }).meta({ description: 'The name a caller gives itself: Bhargav from the lab, or the agent\'s own name, such as Claude Code. A label, not a proof.' })

export const callerOf = (label: string): Caller => (label.trim() === OWNER ? 'owner' : 'agent')

/** What a function may write. A function that only reads writes nothing. */
export const WRITES = {
  worlds: "The database's worlds: a world, its Brief, and whether it is archived.",
  rounds: "The database's rounds.",
  versions: "The database's world versions.",
  elements: "The database's elements in progress: an element, the latest code and controls sent for it, an element's saved versions, and the builds Bhargav approved.",
  plans: "The database's plans: a world's plans, and whether each is approved.",
  pictures: 'The picture folder beside the database.',
} as const
export type Write = keyof typeof WRITES

/** A moment: ISO 8601, in UTC, such as 2026-12-11T09:30:00.000Z. */
export const When = z.iso.datetime({ error: 'must be a moment in ISO 8601, in UTC, such as 2026-12-11T09:30:00.000Z.' }).meta({ description: 'A moment: ISO 8601, in UTC.' })

/** A refusal, as `brgv` answers one: a plain sentence for each problem. */
export const Refusal = z.strictObject({
  ok: z.literal(false),
  problems: z.array(z.string()).min(1).meta({ description: 'What is wrong, a plain sentence each.' }),
}).meta({ title: 'Refusal' })
export type Refusal = z.infer<typeof Refusal>

/** A function's answer: what it gives when it worked, or a refusal. Every answer has `ok`. */
export const answers = <Shape extends z.ZodRawShape, Refused extends z.ZodObject = typeof Refusal>(shape: Shape, refusal?: Refused) =>
  z.union([z.strictObject({ ok: z.literal(true), ...shape }), (refusal ?? Refusal) as Refused])

export interface Fn<Args extends z.ZodObject = z.ZodObject, Answer extends z.ZodType = z.ZodType> {
  /** Its name as a tool, two words joined by _: letters, digits and _ only, as model providers ask. */
  readonly name: string
  /** The server module that carries it out, and the file of the menu it is in. */
  readonly module: Module
  /** What it does, and every rule a caller can run into. */
  readonly description: string
  readonly args: Args
  readonly answer: Answer
  readonly safeToRepeat: boolean
  /** Why calling it twice is harmless, or what a second call does. */
  readonly repeat: string
  readonly writes: readonly Write[]
  readonly callers: readonly Caller[]
}

export const fn = <Args extends z.ZodObject, Answer extends z.ZodType>(f: Fn<Args, Answer>) => f

export type ArgsOf<F extends Fn> = z.infer<F['args']>
export type AnswerOf<F extends Fn> = z.infer<F['answer']>

/** Where a function is called: its name with / for _, so worlds_list is POST /worlds/list. */
export const routeOf = (f: Pick<Fn, 'name'>): string => `/${f.name.replace('_', '/')}`

/** Why a caller may not call a function, in sentences: it gave no label, or the function is the owner's alone.
 * Empty when it may. The server's "who's calling" step asks this before anything else. */
export function callerProblems(f: Pick<Fn, 'name' | 'callers'>, label: unknown): string[] {
  const named = Label.safeParse(label)
  if (!named.success) return [`Every call says who is calling: give your name in the ${CALLER_HEADER} header.`]
  if (f.callers.includes(callerOf(named.data))) return []
  return [`${named.data} may not call ${f.name}: only ${OWNER} does that, in the lab.`]
}

/** A function's arguments, held to its schema: the arguments as the schema reads them, or a refusal in the menu's own
 * sentences. A call that gives none at all (`undefined`, as an empty body is) is read as giving no arguments. */
export function parseArgs<F extends Fn>(f: F, sent: unknown): { readonly ok: true; readonly args: ArgsOf<F> } | Refusal {
  const given = sent === undefined ? {} : sent
  const parsed = f.args.safeParse(given)
  if (parsed.success) return { ok: true, args: parsed.data as ArgsOf<F> }
  return {
    ok: false,
    problems: sentencesOf(parsed.error, given, { whole: `${f.name}'s arguments`, part: path => `The argument "${path}"`, unknown: path => `${f.name} takes no argument "${path}".` }),
  }
}
