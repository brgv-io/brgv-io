/* A world's draft (W-013, W-032): its record as it is being changed, kept on this device and written after every
   change, so quitting the app, or the app being closed under it, loses nothing. It is the device's own, apart from
   the server's rounds: saving a round is how a draft reaches the server. With the record it keeps the round it
   started from (W-017), whose record says what no round holds yet, and the newest round this device has taken in, so
   a round saved since, elsewhere, is told apart. A stored record is read through `convert`, so one written in an older
   format still opens. */
import { convert, emptyRecord, type WorldRecord } from '@brgv/world'

const KEY = (world: string) => `brgv-lab:draft:${world}`

/** Where drafts are kept: the device's storage, or a stand-in in the tests. */
export type Keeper = Pick<Storage, 'getItem' | 'setItem'>
const device = (): Keeper => globalThis.localStorage

/** The round a draft started from: its id, its name, and its record as it was saved. */
export interface Base {
  readonly id: string
  readonly name: string
  readonly record: WorldRecord
}

/** A draft as it is stored. `base` and `seen` came with the rounds; a draft stored before them has neither. */
interface Stored {
  readonly record: unknown
  readonly changedAt: string
  readonly base?: { readonly id: string; readonly name: string; readonly record: unknown } | null
  readonly seen?: string | null
}

export interface Draft {
  readonly record: WorldRecord
  /** The round it started from: none for a new world's first draft. */
  readonly base: Base | null
  /** The newest round this device has taken in: saved, opened, or seen and passed over. None when it has taken in
   * none, so every round of the world is news to it. */
  readonly seen: string | null
  /** Whether this device keeps a draft of the world at all. A device that does not starts from the latest round. */
  readonly kept: boolean
  /** When it last changed on this device; none when there is no draft yet. */
  readonly changedAt?: string
  /** Why the stored draft could not be read, when it could not: the draft then starts empty, and the stored one is
   * kept until the first change. */
  readonly problems?: readonly string[]
}

const fresh = (world: string, problems?: readonly string[]): Draft => ({ record: emptyRecord(world), base: null, seen: null, kept: false, ...(problems ? { problems } : {}) })

export function readDraft(world: string, keeper?: Keeper): Draft {
  let text: string | null
  try {
    text = (keeper ?? device()).getItem(KEY(world))
  } catch {
    return fresh(world, ["This device's storage can't be read, so the draft starts empty and can't be kept."])
  }
  if (text === null) return fresh(world)
  let stored: Stored
  try {
    stored = JSON.parse(text) as Stored
  } catch {
    return fresh(world, ['The draft kept on this device is not JSON.'])
  }
  const converted = convert(stored?.record)
  if (!converted.ok) return fresh(world, converted.problems)
  if (converted.record.world !== world) return fresh(world, [`The draft kept for ${world} is ${converted.record.world}'s.`])
  // The round it started from is only a help: one that can't be read is let go, and the draft is kept.
  const from = stored.base ? convert(stored.base.record) : null
  const base = stored.base && from?.ok && typeof stored.base.id === 'string' && typeof stored.base.name === 'string' ? { id: stored.base.id, name: stored.base.name, record: from.record } : null
  return { record: converted.record, base, seen: typeof stored.seen === 'string' ? stored.seen : null, kept: true, changedAt: stored.changedAt }
}

/** Writes the draft now, before anything else happens. It answers whether it was kept. */
export function writeDraft(draft: Pick<Draft, 'record' | 'base' | 'seen'>, changedAt = new Date().toISOString(), keeper?: Keeper): boolean {
  try {
    const stored: Stored = { record: draft.record, changedAt, base: draft.base, seen: draft.seen }
    ;(keeper ?? device()).setItem(KEY(draft.record.world), JSON.stringify(stored))
    return true
  } catch {
    return false
  }
}

/** Whether two records hold the same world: the same values, whatever order their keys are in (the server's database
 * keeps keys in its own order). */
export function sameRecord(a: unknown, b: unknown): boolean {
  if (Object.is(a, b) || (a === 0 && b === 0)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a)) return a.length === (b as unknown[]).length && a.every((each, i) => sameRecord(each, (b as unknown[])[i]))
  const [keysA, keysB] = [Object.keys(a), Object.keys(b)]
  return keysA.length === keysB.length && keysA.every(key => Object.hasOwn(b, key) && sameRecord((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]))
}

/** Whether a draft holds changes no round holds: it differs from the round it started from, or, with none, from a new
 * world's empty record. */
export const hasChanges = (draft: Pick<Draft, 'record' | 'base'>): boolean => !sameRecord(draft.record, draft.base?.record ?? emptyRecord(draft.record.world))
