/* A world's rounds and versions, as the lab works with them (W-011, W-017, W-032): the list the server last gave,
   saving the draft as a round, opening a round, renaming one, and making a version from one. Saving is safe to
   repeat: the round is named, given its id, drawn and measured once, before it is sent, and a failed save is kept as
   it was prepared, so Try again sends the very same round and the server never makes two; one the server lists all
   the same was saved. Opening a round first keeps any changes no round holds as the round "Before opening …". This
   file holds no screens: they are in `RoundsSheet.tsx` and `World.tsx`, which say what happened with toasts. */
import type { ArgsOf } from '@brgv/api'
import type { Picture } from '@brgv/api/pictures'
import { list as listRounds, rename as renameRound, save as saveRound, show as showRound, type Check, type RoundSummary } from '@brgv/api/rounds'
import { list as listVersions, make as makeVersion, type Version } from '@brgv/api/versions'
import { check, emptyRecord, type Library, type WorldRecord } from '@brgv/world'
import type { DraftStore } from '../draft-store.ts'
import { hasChanges, sameRecord, type Base } from '../drafts.ts'
import { isUnreachable, type Call } from '../server/client.ts'
import { beforeOpening, roundName } from './naming.ts'

/** What drawing the still gave: the still and the Check numbers, or why not. */
export interface Taken {
  readonly still?: Picture
  readonly check?: Check
  readonly problems: readonly string[]
}

export interface Needs {
  readonly call: Call
  readonly library: Library
  /** Draws the record's top-view still and measures it on this device. */
  readonly still: (record: WorldRecord) => Promise<Taken>
  /** A new round's id: a UUID. */
  readonly id: () => string
  readonly now?: () => Date
}

/** A round ready to send, with what drawing its still said. */
interface Prepared {
  readonly args: ArgsOf<typeof saveRound>
  readonly problems: readonly string[]
}

/** How an action went: what it gave, or why not. `unreachable` says the server could not be reached, so trying again
 * later may work. */
export type Outcome<T> =
  | { readonly ok: true; readonly value: T; readonly problems: readonly string[] }
  | { readonly ok: false; readonly unreachable: boolean; readonly problems: readonly string[] }

export interface RoundsState {
  /** The world's rounds, newest first, as the server last listed them: null until it has. */
  readonly rounds: readonly RoundSummary[] | null
  /** Its versions, v1 first. */
  readonly versions: readonly Version[]
  /** Whether the server answered the last time it was asked: null before it is asked. */
  readonly reachable: boolean | null
  /** When the list was last had. */
  readonly listedAt: string | null
  /** What is under way: one thing at a time. */
  readonly busy: 'saving' | 'opening' | null
  /** A save that did not reach the server, kept as it was prepared, for Try again. */
  readonly pending: Prepared | null
  /** Why the server refused the last list of rounds, and of versions, in its words: null when it gave them. */
  readonly refused: { readonly rounds: readonly string[] | null; readonly versions: readonly string[] | null }
}

/** Rounds newer than the newest this device has taken in, newest first: the newer-round notice. */
export interface Newer {
  readonly newest: RoundSummary
  readonly count: number
}

const refused = (problems: readonly string[], unreachable = false) => ({ ok: false, unreachable, problems }) as const

export class Rounds {
  readonly world: string
  readonly draft: DraftStore
  readonly #needs: Needs
  #state: RoundsState = { rounds: null, versions: [], reachable: null, listedAt: null, busy: null, pending: null, refused: { rounds: null, versions: null } }
  #listeners = new Set<() => void>()
  /** The rounds this device saved while the lab is open: never news to it. */
  readonly #own = new Set<string>()
  /** Each list asked for, and each change made here to the rounds or versions, takes the next number; `#had` is the
   * newest one in hand, so an answer to a list asked for before it is out of date. */
  #asked = 0
  #had = 0

  constructor(draft: DraftStore, needs: Needs) {
    this.world = draft.world
    this.draft = draft
    this.#needs = needs
  }

  get state(): RoundsState {
    return this.#state
  }

  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener)
    return () => void this.#listeners.delete(listener)
  }

  #set(change: Partial<RoundsState>) {
    this.#state = { ...this.#state, ...change }
    for (const listener of this.#listeners) listener()
  }

  /** A change made here to the rounds or versions: a list asked for before it is out of date. */
  #change(change: Partial<RoundsState>) {
    this.#had = ++this.#asked
    this.#set(change)
  }

  #now = () => (this.#needs.now ?? (() => new Date()))().toISOString()

  /** Asks the server for the rounds and versions again. When it can't be reached, the last list stays; when it refuses
   * one, the last of that stays and why is kept, to show. An answer to a list asked for before a newer one was had, or
   * before a change made here, is let go. A save waiting for Try again that the server lists was saved. */
  async refresh(): Promise<void> {
    const asked = ++this.#asked
    const [rounds, versions] = await Promise.all([this.#needs.call(listRounds, { world: this.world }), this.#needs.call(listVersions, { world: this.world })])
    if (asked < this.#had) return
    this.#had = asked
    if (isUnreachable(rounds) || isUnreachable(versions)) return this.#set({ reachable: false })
    const pending = this.#state.pending
    const kept = rounds.ok && pending ? rounds.rounds.find(round => round.id === pending.args.id) : undefined
    if (kept && pending) this.#took(pending, kept)
    this.#set({
      reachable: true,
      ...(kept ? { pending: null } : {}),
      ...(rounds.ok ? { rounds: rounds.rounds, listedAt: this.#now() } : {}),
      ...(versions.ok ? { versions: versions.versions } : {}),
      refused: { rounds: rounds.ok ? null : rounds.problems, versions: versions.ok ? null : versions.problems },
    })
    if (rounds.ok) this.#catchUp(rounds.rounds)
  }

  /** The newest round seen moves up over the rounds this device saved that sit right above it in the server's list. A
   * round saved elsewhere in between stops it, so it is still news. */
  #catchUp(listed: readonly RoundSummary[]) {
    const { seen } = this.draft.state
    let at = seen === null ? listed.length : listed.findIndex(round => round.id === seen)
    while (at > 0 && this.#own.has(listed[at - 1]!.id)) at--
    if (at >= 0 && at < listed.length && listed[at]!.id !== seen) this.draft.see(listed[at]!.id)
  }

  /** The newest round this device has taken in once it opens a round or passes over the notice: the newest the server
   * listed that it didn't save itself, unless the one seen is newer. A round saved elsewhere since stays news. */
  #takenIn(): string | null {
    const { seen } = this.draft.state
    return this.#state.rounds?.find(round => round.id === seen || !this.#own.has(round.id))?.id ?? seen
  }

  /** The rounds saved since the newest this device has taken in, other than its own and the one its draft started
   * from. */
  newer(): Newer | null {
    const { rounds } = this.#state
    if (!rounds?.length) return null
    const { seen, base } = this.draft.state
    const at = seen === null ? -1 : rounds.findIndex(round => round.id === seen)
    const since = (at < 0 ? rounds : rounds.slice(0, at)).filter(round => round.id !== base?.id && !this.#own.has(round.id))
    return since.length ? { newest: since[0]!, count: since.length } : null
  }

  /** Passes over the newer rounds: the notice stays away until another is saved. */
  keepWorking() {
    const taken = this.#takenIn()
    if (taken) this.draft.see(taken)
  }

  /** The number the next version gets. */
  nextVersion(): number {
    return Math.max(0, ...this.#state.versions.map(version => version.number)) + 1
  }

  /** Names the record's round, gives it its id, and draws and measures its still, once. A record that fails the check
   * is refused here, in the check's own words, as the server would. */
  async #prepare(record: WorldRecord, base: Base | null, name?: string): Promise<Outcome<Prepared>> {
    const checked = check(record, this.#needs.library)
    if (!checked.ok) return refused(checked.problems)
    const taken = await this.#needs.still(record)
    const args: ArgsOf<typeof saveRound> = {
      world: this.world,
      id: this.#needs.id(),
      name: name ?? roundName(base?.record ?? emptyRecord(this.world), record, this.#needs.library),
      step: 'terrain',
      from: base?.id ?? null,
      record: structuredClone(record),
      ...(taken.still ? { still: taken.still } : {}),
      ...(taken.check ? { check: taken.check } : {}),
    }
    return { ok: true, value: { args, problems: taken.problems }, problems: [] }
  }

  /** The save waiting for Try again, when it holds this record and started from this round: it is sent again as it
   * was, under its own id, so the server never makes two rounds of it. */
  #waiting(record: WorldRecord, base: Base | null): Outcome<Prepared> | null {
    const pending = this.#state.pending
    return pending && sameRecord(pending.args.record, record) && pending.args.from === (base?.id ?? null) ? { ok: true, value: pending, problems: [] } : null
  }

  /** A prepared round the server holds: it is this device's own, and the draft starts from it while it still starts
   * from the round it was saved from. */
  #took(prepared: Prepared, round: RoundSummary) {
    const { from, name, record } = prepared.args
    this.#own.add(round.id)
    if ((this.draft.state.base?.id ?? null) === from) this.draft.saved({ id: round.id, name: round.name || name, record })
  }

  /** Sends a prepared round. On its way back the draft starts from it; if the server can't be reached it is kept for
   * Try again; if the server refuses it, it is let go, and the next save is a new round. One the server lists all the
   * same was saved: sent again after it was renamed elsewhere, it is refused only for its old name. */
  async #send(prepared: Prepared): Promise<Outcome<RoundSummary>> {
    const again = prepared === this.#state.pending
    const answer = await this.#needs.call(saveRound, prepared.args)
    if (answer.ok) {
      this.#took(prepared, answer.round)
      const others = (this.#state.rounds ?? []).filter(round => round.id !== answer.round.id && round.id !== prepared.args.id)
      this.#change({ pending: null, reachable: true, rounds: [answer.round, ...others] })
      return { ok: true, value: answer.round, problems: prepared.problems }
    }
    if (again && !isUnreachable(answer)) await this.refresh()
    const listed = this.#own.has(prepared.args.id) ? this.#state.rounds?.find(round => round.id === prepared.args.id) : undefined
    if (listed) return { ok: true, value: listed, problems: prepared.problems }
    if (isUnreachable(answer)) {
      this.#set({ pending: prepared, reachable: false })
      return refused(answer.problems, true)
    }
    this.#set({ pending: null })
    return refused(answer.problems)
  }

  /** Saves the draft as a round. A save that failed with the draft as it is now is sent again as it was, under its
   * own id, so pressing Save round again is as safe as Try again. */
  async save(): Promise<Outcome<RoundSummary>> {
    if (this.#state.busy) return refused(['Wait for the round on its way first.'])
    this.#set({ busy: 'saving' })
    try {
      const { record, base } = this.draft.state
      const ready = this.#waiting(record, base) ?? (await this.#prepare(record, base))
      if (!ready.ok) return ready
      return await this.#send(ready.value)
    } finally {
      this.#set({ busy: null })
    }
  }

  /** Sends the save that failed again, exactly as it was. `id` is the round the asking toast is about: one the server
   * has listed since was saved, and nothing is sent. */
  async retry(id?: string): Promise<Outcome<RoundSummary>> {
    const pending = this.#state.pending
    const listed = !pending && id !== undefined && this.#own.has(id) ? this.#state.rounds?.find(round => round.id === id) : undefined
    if (listed) return { ok: true, value: listed, problems: [] }
    if (!pending) return refused(['There is no save waiting to be tried again.'])
    if (this.#state.busy) return refused(['Wait for the round on its way first.'])
    this.#set({ busy: 'saving' })
    try {
      return await this.#send(pending)
    } finally {
      this.#set({ busy: null })
    }
  }

  /** Opens a round: its record becomes the draft, as one step undo can take back. Changes no round holds are first
   * saved as the round "Before opening …"; if that can't be saved, nothing is opened and the draft stays as it is. A
   * draft changed while the round was on its way is not replaced either. It answers with the round kept, when one
   * was, and the Open's mark in the draft's steps. */
  async open(round: RoundSummary): Promise<Outcome<{ readonly kept: RoundSummary | null; readonly opened: symbol }>> {
    if (this.#state.busy) return refused(['Wait for the round on its way first.'])
    this.#set({ busy: 'opening' })
    try {
      const { record, base } = this.draft.state
      let kept: RoundSummary | null = null
      let stillProblems: readonly string[] = []
      if (hasChanges(this.draft.state)) {
        const ready = this.#waiting(record, base) ?? (await this.#prepare(record, base, beforeOpening(round.name)))
        if (!ready.ok) return refused([`Your changes can't be kept as a round, so “${round.name}” wasn't opened:`, ...ready.problems])
        const sent = await this.#send(ready.value)
        if (!sent.ok) return refused([`Your changes couldn't be kept as a round, so “${round.name}” wasn't opened:`, ...sent.problems], sent.unreachable)
        kept = sent.value
        stillProblems = sent.problems
      }
      const shown = await this.#needs.call(showRound, { world: this.world, round: round.id })
      if (!shown.ok) {
        if (isUnreachable(shown)) this.#set({ reachable: false })
        return refused([`“${round.name}” couldn't be opened:`, ...shown.problems], isUnreachable(shown))
      }
      // Changes made while it was on its way are in no round: the draft stays, and Open can be pressed again.
      if (!sameRecord(this.draft.state.record, record)) return refused([`The draft changed while “${round.name}” was opening, so nothing was opened.`, 'Open it again to keep your changes first.'])
      // Undoing the Open brings the draft back starting from the round that now holds it.
      const before = this.draft.state.base
      const opened = this.draft.open({ id: shown.round.id, name: shown.round.name, record: shown.round.record }, before, this.#takenIn())
      this.#set({ pending: null })
      return { ok: true, value: { kept, opened }, problems: stillProblems }
    } finally {
      this.#set({ busy: null })
    }
  }

  async rename(round: string, name: string): Promise<Outcome<RoundSummary>> {
    const answer = await this.#needs.call(renameRound, { world: this.world, round, name })
    if (!answer.ok) return refused(answer.problems, isUnreachable(answer))
    this.draft.renamed(answer.round.id, answer.round.name)
    this.#change({ rounds: (this.#state.rounds ?? []).map(each => (each.id === answer.round.id ? answer.round : each)) })
    return { ok: true, value: answer.round, problems: [] }
  }

  /** "Make this vN": the next version, from this round, at once. A version made meanwhile elsewhere is refused by the
   * server; the list is then asked for again. */
  async makeVersion(round: string): Promise<Outcome<Version>> {
    const answer = await this.#needs.call(makeVersion, { world: this.world, round, number: this.nextVersion() })
    if (!answer.ok) {
      if (!isUnreachable(answer)) await this.refresh()
      return refused(answer.problems, isUnreachable(answer))
    }
    this.#change({ versions: [...this.#state.versions.filter(each => each.number !== answer.version.number), answer.version].sort((a, b) => a.number - b.number) })
    return { ok: true, value: answer.version, problems: [] }
  }
}
