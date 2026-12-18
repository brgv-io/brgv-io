/* The world commands (W-026, W-031): an agent's way to work on a world. world open starts a draft from a round on
   brgv.io's server, world set changes it, held to @brgv/world's check, world still has the server draw it, and world
   round save sends it as a round. A draft is .brgv/worlds/<world>.json in the checkout: the folder holds a .gitignore
   of its own, so git ignores it in every checkout, and nothing in it reaches the public repository. */
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import type { Picture } from '@brgv/api/pictures'
import * as rounds from '@brgv/api/rounds'
import { still, type View } from '@brgv/api/stills'
import { LIBRARY } from '@brgv/motifs'
import { WorldId, WorldRecord, check, emptyRecord, find, isPruned, labelOf, usedBy, type Stage } from '@brgv/world'
import { DRAFTS, STILLS } from '../declaration.ts'
import { fromTop, type Garden } from '../garden.ts'
import { call, serverOf, type Called, type Server } from '../server.ts'
import type { Answer } from './index.ts'

/** A draft: the record being changed, the record of the round it started from, and that round. While a round is
 * being sent, its id and name are kept here first, so a retry sends the same round. */
export const Draft = z.strictObject({
  world: WorldId,
  from: rounds.RoundId.nullable(),
  opened: WorldRecord,
  record: WorldRecord,
  saving: z.strictObject({ id: rounds.RoundId, name: z.string() }).optional(),
})
export type Draft = z.infer<typeof Draft>

const no = (...problems: string[]) => ({ ok: false as const, problems })
const unsaved = (draft: Draft) => !isDeepStrictEqual(draft.record, draft.opened)
const pending = (world: string) => `A round of ${world} was being saved from this draft and is not known to be saved: run brgv world round save ${world} again first, which sends the same round.`
const kept = (world: string, id: string) => `The draft keeps the round's id, ${id}: brgv world round save ${world} again sends the same round, and never makes two.`

/** The refusals of a round that mean it was not saved and never will be as it was sent: its arguments, its caller, its
 * world or its record (400, 403, 404, 413, 422). After any other, such as 503, a retry may save it. */
const NEVER = [400, 403, 404, 413, 422]
/** The refusal of an id that holds a round already. */
const TAKEN = 409

/** Writes a file of the .brgv folder in one step, making the folder, and its .gitignore, the first time. The
 * element commands keep their files with it too. */
export function keep(garden: Garden, file: string, data: string | Buffer) {
  const folder = join(garden.root, '.brgv')
  mkdirSync(dirname(file), { recursive: true })
  const ignore = join(folder, '.gitignore')
  if (!existsSync(ignore)) writeFileSync(ignore, "# The brgv world commands' drafts and stills: this checkout's own, never in git.\n*\n")
  const temp = join(dirname(file), `.brgv-${process.pid}-${randomUUID()}`)
  writeFileSync(temp, data)
  renameSync(temp, file)
}

const draftFile = (garden: Garden, world: string) => join(garden.root, DRAFTS, `${world}.json`)
const saveDraft = (garden: Garden, file: string, draft: Draft) => keep(garden, file, `${JSON.stringify(draft, null, 2)}\n`)

/** The draft of a world, when there is one, or why it cannot be read. */
function readDraft(garden: Garden, world: string): { readonly ok: true; readonly draft: Draft; readonly file: string } | { readonly ok: false; readonly problems: string[]; readonly none?: true } {
  const file = draftFile(garden, world)
  if (!existsSync(file)) return { ...no(`There is no draft of ${world} here: start one with brgv world open ${world}.`), none: true }
  let read
  try {
    read = Draft.safeParse(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    read = undefined
  }
  if (!read?.success || read.data.world !== world) return no(`${fromTop(garden, file)} is not a draft brgv can read: remove it, and start again with brgv world open ${world}.`)
  return { ok: true, draft: read.data, file }
}

/** The answer when a call got none: why, and what to do. */
const unanswered = <F extends Parameters<typeof call>[1]>(called: Extract<Called<F>, { answered: false }>) => no(...called.problems)

/** An element version as a sentence names it, such as Dunes v1. */
const usedLabels = (record: WorldRecord) => usedBy(record).map(used => {
  const version = find(LIBRARY, used.element, used.version)
  return version ? labelOf(version) : `${used.element} v${used.version}`
})

export async function open({ world, round }: { world: string; round?: string }, garden: Garden): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const now = readDraft(garden, world)
  if (!now.ok && !now.none) return now
  if (now.ok && now.draft.saving) return no(pending(world))
  if (now.ok && unsaved(now.draft)) return no(`The draft of ${world} has changes not saved as a round: save them with brgv world round save ${world}, or remove ${fromTop(garden, now.file)} to start again.`)

  let id = round?.toLowerCase()
  if (!id) {
    const listed = await call(reached.server, rounds.list, { world })
    if (!listed.answered) return unanswered(listed)
    if (!listed.answer.ok) return listed.answer
    id = listed.answer.rounds[0]?.id
  }
  let draft: Draft = { world, from: null, opened: emptyRecord(world), record: emptyRecord(world) }
  let from = null
  if (id) {
    const shown = await call(reached.server, rounds.show, { world, round: id })
    if (!shown.answered) return unanswered(shown)
    if (!shown.answer.ok) return shown.answer
    const { round: opened } = shown.answer
    draft = { world, from: opened.id, opened: opened.record, record: opened.record }
    from = { id: opened.id, name: opened.name, savedBy: opened.savedBy, savedAt: opened.savedAt }
  }
  const file = draftFile(garden, world)
  const changed = !now.ok || !isDeepStrictEqual(now.draft, draft)
  if (changed) saveDraft(garden, file, draft)
  return { ok: true, changed, world, file: fromTop(garden, file), from, uses: usedLabels(draft.record) }
}

export async function set({ world, path, value }: { world: string; path: string; value: unknown }, garden: Garden, { byHand = false } = {}): Promise<Answer> {
  const read = readDraft(garden, world)
  if (!read.ok) return read
  if (read.draft.saving) return no(pending(world))
  // By hand the value is a word: JSON when it reads as JSON, text when not. Given as JSON, it is taken as it is.
  const given = byHand && typeof value === 'string' ? jsonOr(value) : value
  const record = structuredClone(read.draft.record)
  const put = putAt(record, path.split('.'), given)
  if (!put.ok) return put
  if (record.world !== world) return no(`A draft's record stays its world's: its "world" is ${world}.`)
  const checked = check(record, LIBRARY)
  if (!checked.ok) return no(...checked.problems)
  const changed = !isDeepStrictEqual(put.was, given)
  if (changed) saveDraft(garden, read.file, { ...read.draft, record })
  return { ok: true, changed, world, path, ...(put.was === undefined ? {} : { was: put.was }), now: given, file: fromTop(garden, read.file) }
}

function jsonOr(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/** Puts `value` at `at` in a record, changing it in place: an existing part, or one more place at a list's end, or a
 * new name in an object, which the check then judges. Answers what was there before. */
function putAt(root: unknown, at: readonly string[], value: unknown): { readonly ok: true; readonly was: unknown } | { readonly ok: false; readonly problems: string[] } {
  let here = root
  for (const [i, key] of at.entries()) {
    const last = i === at.length - 1
    const within = at.slice(0, i).join('.')
    const where = at.slice(0, i + 1).join('.')
    if (Array.isArray(here)) {
      if (!/^\d+$/.test(key)) return no(`The record's "${within}" is a list: give a place in it, counted from 0, not "${key}".`)
      const place = Number(key)
      if (place > here.length || (place === here.length && !last)) return no(`The record has no "${where}": its "${within}" holds ${here.length}, counted from 0.`)
      if (last) {
        const was: unknown = here[place]
        here[place] = value
        return { ok: true, was }
      }
      here = here[place]
    } else if (here !== null && typeof here === 'object' && key !== '__proto__') {
      const object = here as Record<string, unknown>
      if (last) {
        const was = Object.hasOwn(object, key) ? object[key] : undefined
        object[key] = value
        return { ok: true, was }
      }
      if (!Object.hasOwn(object, key)) return no(`The record has no part called "${where}".`)
      here = object[key]
    } else return no(`The record has no part called "${where}".`)
  }
  return no('A path names at least one part of the record.')
}

export async function worldStill({ world, view = 'top', element, stage }: { world: string; view?: 'top' | 'element'; element?: string; stage?: string }, garden: Garden): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const read = readDraft(garden, world)
  if (!read.ok) return read
  let seen: View = { kind: 'top' }
  if (view === 'element') {
    const at = placeOf(read.draft.record, element!)
    if (typeof at !== 'number') return at
    seen = { kind: 'element', at, stage: stage! }
  }
  const drawn = await call(reached.server, still, { source: { kind: 'record', record: read.draft.record }, view: seen }, { seconds: 120 })
  if (!drawn.answered) return unanswered(drawn)
  if (!drawn.answer.ok) return drawn.answer
  const file = keepStill(garden, world, seen, drawn.answer.picture)
  return { ok: true, world, view: seen, file, numbers: drawn.answer.numbers }
}

/** An element's place in Terrain, from its id or its place; or why there is none. */
function placeOf(record: WorldRecord, element: string): number | ReturnType<typeof no> {
  const { terrain } = record
  if (/^\d+$/.test(element)) {
    const at = Number(element)
    return at < terrain.length ? at : no(`The draft of ${record.world} has no element at place ${at}: Terrain holds ${terrain.length}, counted from 0.`)
  }
  const places = terrain.flatMap((placed, at) => (placed.element === element ? [at] : []))
  if (places.length === 1) return places[0]!
  if (places.length === 0) return no(`The draft of ${record.world} has no ${element} in Terrain: it holds ${terrain.map(placed => placed.element).join(', ') || 'nothing yet'}.`)
  return no(`${element} is in Terrain ${places.length} times, at ${places.join(' and ')}: give its place instead, counted from 0.`)
}

/** Saves a still in .brgv/stills, under its world, its view and its own bytes, so each picture keeps its file. */
function keepStill(garden: Garden, world: string, view: View, picture: Picture): string {
  const bytes = Buffer.from(picture.data, 'base64')
  const seen = view.kind === 'top' ? 'top' : `${view.at}-${view.stage}`
  const file = join(garden.root, STILLS, `${world}-${seen}-${createHash('sha256').update(bytes).digest('hex').slice(0, 12)}.${picture.type === 'image/png' ? 'png' : 'jpg'}`)
  if (!existsSync(file)) keep(garden, file, bytes)
  return fromTop(garden, file)
}

export async function roundSave({ world, name }: { world: string; name?: string }, garden: Garden): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const read = readDraft(garden, world)
  if (!read.ok) return read
  const { draft, file } = read
  if (!draft.saving && !unsaved(draft)) return { ok: true, saved: false, world, from: draft.from }
  if (draft.saving && name !== undefined && name !== draft.saving.name) return no(`A round of ${world} is being saved from this draft as "${draft.saving.name}": run brgv world round save ${world} again without a name, which sends that same round.`)

  // The id and the name are kept before the round is sent, so a retry after a lost answer sends the same round.
  const saving = draft.saving ?? { id: randomUUID(), name: name ?? nameFor(draft.opened, draft.record) }
  if (!draft.saving) saveDraft(garden, file, { ...draft, saving })
  const sent = await call(reached.server, rounds.save, { world, id: saving.id, name: saving.name, step: 'terrain', from: draft.from, record: draft.record }, { seconds: 60 })
  if (!sent.answered) return no(...sent.problems, kept(world, saving.id))
  let round: rounds.RoundSummary
  if (sent.answer.ok) round = sent.answer.round
  else {
    const after = await afterRefusal(reached.server, world, saving.id, draft.record, sent.status)
    if (after === 'unknown') return no(...sent.answer.problems, kept(world, saving.id))
    if (after === 'never') {
      // The round was not saved: the draft is as it was, to change and save again.
      saveDraft(garden, file, { world, from: draft.from, opened: draft.opened, record: draft.record })
      return sent.answer
    }
    round = after
  }
  saveDraft(garden, file, { world, from: round.id, opened: draft.record, record: draft.record })

  const drawn = await call(reached.server, still, { source: { kind: 'round', world, round: round.id }, view: { kind: 'top' } }, { seconds: 120 })
  const why = !drawn.answered ? drawn.problems : drawn.answer.ok ? [] : drawn.answer.problems
  const summary = { id: round.id, name: round.name, savedBy: round.savedBy, savedAt: round.savedAt, from: round.from, uses: usedLabels(draft.record) }
  if (drawn.answered && drawn.answer.ok) return { ok: true, saved: true, world, round: summary, still: keepStill(garden, world, { kind: 'top' }, drawn.answer.picture), numbers: drawn.answer.numbers }
  return { ok: true, saved: true, world, round: summary, still: null, warnings: [`The round is saved, and its still could not be drawn now: ${why.join(' ')} The server draws it once its renderer can.`] }
}

/** What a refused save of the round `id` came to: that round after all, when the id is taken by a round holding this
 * record, as after a retry of a round renamed in the lab since; 'never' when the round was not saved and never will be
 * as it was sent; and 'unknown' when a retry may save it, so the draft keeps the id. */
async function afterRefusal(server: Server, world: string, id: string, record: WorldRecord, status: number): Promise<rounds.Round | 'never' | 'unknown'> {
  if (status !== TAKEN) return NEVER.includes(status) ? 'never' : 'unknown'
  const shown = await call(server, rounds.show, { world, round: id })
  if (!shown.answered) return 'unknown'
  if (shown.answer.ok) return isDeepStrictEqual(shown.answer.round.record, record) ? shown.answer.round : 'never'
  return shown.status === 404 ? 'never' : 'unknown'
}

/** A round's name, from what changed since the round its draft started from, as the lab names one: each element and
 * stage whose settings changed, such as "Dunes · Blobs"; Terrain when elements came, went or moved. */
export function nameFor(opened: WorldRecord, record: WorldRecord): string {
  const same = opened.terrain.length === record.terrain.length && opened.terrain.every((placed, at) => placed.element === record.terrain[at]!.element && placed.version === record.terrain[at]!.version)
  if (!same) return 'Terrain'
  const names = [...new Set(record.terrain.flatMap((placed, at) => {
    const paths = changedPaths(opened.terrain[at]!.settings, placed.settings)
    if (!paths.length) return []
    const version = find(LIBRARY, placed.element, placed.version)
    if (!version || isPruned(version)) return [placed.element]
    const stages = version.stages.filter(stage => paths.some(path => owns(stage, path)))
    return stages.length ? stages.map(stage => `${version.name} · ${stage.title}`) : [version.name]
  }))]
  if (!names.length) return 'Terrain'
  const all = names.join(', ')
  return all.length <= rounds.ROUND_NAME_MOST ? all : `${names[0]} and ${names.length - 1} more`
}

/** Whether a setting's path is one of a stage's own: its controls', or a slot's of its pick. */
const owns = (stage: Stage, path: string) =>
  [...stage.controls, ...Object.values(stage.pick?.slots ?? {}).flat()].some(own => own === path || path.startsWith(`${own}.`) || own.startsWith(`${path}.`))

/** The paths of the values that differ between two settings, to their leaves. */
function changedPaths(a: unknown, b: unknown, at = ''): string[] {
  const parts = (v: unknown) => (v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : undefined)
  const [x, y] = [parts(a), parts(b)]
  if (!x || !y || Array.isArray(x) !== Array.isArray(y)) return isDeepStrictEqual(a, b) ? [] : [at]
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap(key => changedPaths(x[key], y[key], at ? `${at}.${key}` : key))
}
