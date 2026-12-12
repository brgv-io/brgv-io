/* A world's draft (W-013, W-032): its record as it is being changed, kept on this device and written after every
   change, so quitting the app, or the app being closed under it, loses nothing. It is the device's own, apart from
   the server's rounds: saving a round is how a draft reaches the server. A stored draft is read through `convert`,
   so one written in an older format still opens. */
import { convert, emptyRecord, type WorldRecord } from '@brgv/world'

const KEY = (world: string) => `brgv-lab:draft:${world}`

/** A draft as it is stored. */
interface Stored {
  readonly record: unknown
  readonly changedAt: string
}

export interface Draft {
  readonly record: WorldRecord
  /** When it last changed on this device; none when there is no draft yet. */
  readonly changedAt?: string
  /** Why the stored draft could not be read, when it could not: the draft then starts empty, and the stored one is
   * kept until the first change. */
  readonly problems?: readonly string[]
}

export function readDraft(world: string): Draft {
  let text: string | null
  try {
    text = localStorage.getItem(KEY(world))
  } catch {
    return { record: emptyRecord(world), problems: ["This device's storage can't be read, so the draft starts empty and can't be kept."] }
  }
  if (text === null) return { record: emptyRecord(world) }
  let stored: Stored
  try {
    stored = JSON.parse(text) as Stored
  } catch {
    return { record: emptyRecord(world), problems: ['The draft kept on this device is not JSON.'] }
  }
  const converted = convert(stored?.record)
  if (!converted.ok) return { record: emptyRecord(world), problems: converted.problems }
  if (converted.record.world !== world) return { record: emptyRecord(world), problems: [`The draft kept for ${world} is ${converted.record.world}'s.`] }
  return { record: converted.record, changedAt: stored.changedAt }
}

/** Writes the draft now, before anything else happens. It answers whether it was kept. */
export function writeDraft(record: WorldRecord, changedAt = new Date().toISOString()): boolean {
  try {
    localStorage.setItem(KEY(record.world), JSON.stringify({ record, changedAt } satisfies Stored))
    return true
  } catch {
    return false
  }
}
