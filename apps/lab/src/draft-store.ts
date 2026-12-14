/* A world's draft while the lab is open: the record, changed only through `change`, written to the device after every
   change (`drafts.ts`), with undo and redo in memory. Undo and redo are the draft's only: the Brief, saved to the
   server on its own, is not undone. A run of changes to one control, as a slider is dragged, is one step back.
   Opening a round is one step back too, so undo can undo an Open: it puts back the record and the round it started
   from. Saving a round moves the round the draft started from, and is not undone: the round is saved.
   There is one store for each world for as long as the lab is open, so a save that finishes after its page has
   closed still lands, and undo is still there when the page opens again. */
import { emptyRecord, type WorldRecord } from '@brgv/world'
import { hasChanges, readDraft, writeDraft, type Base, type Draft, type Keeper } from './drafts.ts'

/** How long changes to one control keep joining the same step back, in ms. */
const JOINED = 1000
/** How many steps back are kept. */
const STEPS_BACK = 200

/** One step back or forward: a record, and, for an Open, the round the draft started from with it. */
interface Step {
  readonly record: WorldRecord
  /** Undefined when the step did not move the round the draft started from. */
  readonly base?: Base | null
  /** The Open that made the step, which undo and redo carry, so the toast's Undo can tell it is still the last. */
  readonly open?: symbol
}

export interface DraftState {
  readonly record: WorldRecord
  readonly base: Base | null
  readonly seen: string | null
  readonly past: readonly Step[]
  readonly future: readonly Step[]
  /** Why the stored draft could not be read, until the first change replaces it. */
  readonly problems?: readonly string[]
  /** Whether the last change was written to the device. */
  readonly kept: boolean
  /** Whether the draft holds changes no round holds: the dot on Save round. */
  readonly changed: boolean
}

export class DraftStore {
  #state: DraftState
  #last: { key?: string; at: number } = { at: 0 }
  #listeners = new Set<() => void>()
  readonly #keeper: Keeper | undefined
  readonly #now: () => number

  constructor(draft: Draft, options: { keeper?: Keeper; now?: () => number } = {}) {
    this.#keeper = options.keeper
    this.#now = options.now ?? Date.now
    this.#state = { record: draft.record, base: draft.base, seen: draft.seen, past: [], future: [], kept: true, changed: hasChanges(draft), ...(draft.problems ? { problems: draft.problems } : {}) }
  }

  get state(): DraftState {
    return this.#state
  }

  get world(): string {
    return this.#state.record.world
  }

  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener)
    return () => void this.#listeners.delete(listener)
  }

  /** Sets the draft and writes it to the device, unless `write` is false. */
  #put(next: Omit<DraftState, 'kept' | 'changed' | 'problems'> & { problems?: readonly string[] }, write = true) {
    const kept = write ? writeDraft(next, new Date(this.#now()).toISOString(), this.#keeper) : this.#state.kept
    this.#state = { ...next, kept, changed: hasChanges(next) }
    for (const listener of this.#listeners) listener()
  }

  /** Changes the record. Changes given the same `key` within a second are one step back. */
  readonly change = (make: (record: WorldRecord) => WorldRecord, key?: string) => {
    const now = this.#state
    const record = make(now.record)
    if (record === now.record) return
    const at = this.#now()
    const joined = key !== undefined && key === this.#last.key && at - this.#last.at < JOINED
    this.#last = { key, at }
    this.#put({ record, base: now.base, seen: now.seen, past: joined ? now.past : [...now.past, { record: now.record }].slice(-STEPS_BACK), future: [] })
  }

  readonly undo = () => {
    const now = this.#state
    const step = now.past.at(-1)
    if (!step) return
    this.#last = { at: 0 }
    const moves = step.base !== undefined
    this.#put({
      record: step.record,
      base: moves ? step.base! : now.base,
      seen: now.seen,
      past: now.past.slice(0, -1),
      future: [{ record: now.record, ...(moves ? { base: now.base } : {}), ...(step.open ? { open: step.open } : {}) }, ...now.future],
    })
  }

  readonly redo = () => {
    const now = this.#state
    const [step, ...future] = now.future
    if (!step) return
    this.#last = { at: 0 }
    const moves = step.base !== undefined
    this.#put({
      record: step.record,
      base: moves ? step.base! : now.base,
      seen: now.seen,
      past: [...now.past, { record: now.record, ...(moves ? { base: now.base } : {}), ...(step.open ? { open: step.open } : {}) }],
      future,
    })
  }

  /** Puts a round's record in the draft, as one step back. Undoing it brings back the record as it was, starting from
   * `kept`: the round "Before opening …" that now holds it, or, when it had no changes, the round it started from. It
   * answers with the Open's mark, which `isLast` knows its step by. */
  open(round: Base, kept: Base | null, seen: string | null): symbol {
    const now = this.#state
    const open = Symbol(round.name)
    this.#last = { at: 0 }
    this.#put({
      record: structuredClone(round.record),
      base: round,
      seen: seen ?? now.seen,
      past: [...now.past, { record: now.record, base: kept, open }].slice(-STEPS_BACK),
      future: [],
    })
    return open
  }

  /** Whether the last step back is still the one the Open with this mark made. */
  isLast(open: symbol): boolean {
    return this.#state.past.at(-1)?.open === open
  }

  /** A round was saved from `record`: the draft now starts from it. The newest round seen stays where it was, since a
   * round saved elsewhere meanwhile is still news; the device's own rounds are passed over by `Rounds`. */
  saved(round: Base) {
    const now = this.#state
    this.#put({ ...now, base: round })
  }

  /** The newest round this device has taken in. A stored draft that could not be read stays until the first change, as
   * the page says, so then it is kept here only, and written with that change. */
  see(id: string) {
    const now = this.#state
    if (now.seen === id) return
    this.#put({ ...now, seen: id }, !now.problems)
  }

  /** A round was renamed: the name of the round the draft started from follows it. */
  renamed(id: string, name: string) {
    const now = this.#state
    const rename = (base: Base | null | undefined) => (base && base.id === id ? { ...base, name } : base)
    const steps = (list: readonly Step[]) => list.map(step => (step.base !== undefined ? { ...step, base: rename(step.base)! } : step))
    if (now.base?.id !== id && ![...now.past, ...now.future].some(step => step.base?.id === id)) return
    this.#put({ ...now, base: rename(now.base) ?? null, past: steps(now.past), future: steps(now.future) })
  }
}

const stores = new Map<string, DraftStore>()

/** The world's draft store, made on first asking from what the device keeps, or from `start` when it keeps nothing
 * (a device that opens a world for the first time starts from its latest round). */
export function draftOf(world: string, start?: () => Draft): DraftStore {
  let store = stores.get(world)
  if (!store) {
    const read = readDraft(world)
    store = new DraftStore(!read.kept && !read.problems && start ? start() : read)
    stores.set(world, store)
  }
  return store
}

/** Whether the lab already holds a store for the world, so its draft needs nothing from the server to start. */
export const hasDraftStore = (world: string) => stores.has(world)

/** A world's empty draft: no round, nothing seen. */
export const emptyDraft = (world: string): Draft => ({ record: emptyRecord(world), base: null, seen: null, kept: false })
