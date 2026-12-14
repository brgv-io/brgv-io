/* A round's name, worked out before it is sent from what changed since the round its draft started from (W-017,
   W-019): "Dunes · Blobs" when several of a stage's settings changed, "Sky · Daylight" when one did, "Dunes and Sky
   added", "Sky removed", joined by "; " when more than one thing changed. It can be renamed after. */
import { ROUND_NAME_MOST } from '@brgv/api/rounds'
import { find, isPruned, settingsOf, type ElementVersion, type Library, type Placed, type WorldRecord } from '@brgv/world'
import { sameRecord } from '../drafts.ts'

/** "Dunes", "Dunes and Sky", "Dunes, Sky and Grass". */
export const listed = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

const versionIn = (library: Library, placed: Placed): ElementVersion | undefined => {
  const version = find(library, placed.element, placed.version)
  return version && !isPruned(version) ? version : undefined
}

/** Each placed element's name in a record: "Dunes", or "Dunes 2" for the second of two. */
function labelsOf(record: WorldRecord, library: Library): string[] {
  const names = record.terrain.map(each => find(library, each.element, each.version)?.name ?? each.element)
  return names.map((name, at) => {
    const same = record.terrain.filter(each => each.element === record.terrain[at]!.element).length
    if (same < 2) return name
    return `${name} ${record.terrain.slice(0, at + 1).filter(each => each.element === record.terrain[at]!.element).length}`
  })
}

/** A setting's title as its control says it, without the unit: "Sun height (°)" is "Sun height". */
const titleOf = (control: unknown, path: string): string => {
  const meta = (control as { meta?: () => { title?: unknown } | undefined }).meta?.()
  const title = typeof meta?.title === 'string' ? meta.title : path
  return title.replace(/\s*\([^)]*\)\s*$/, '')
}

/** The value at a path of an element's settings. */
const at = (settings: unknown, path: string): unknown => path.split('.').reduce<unknown>((value, key) => (value as Record<string, unknown> | undefined)?.[key], settings)

/** What changed in one placed element's settings: the one setting's title, or the titles of the stages that own
 * what changed, in stage order. Nothing when nothing did. */
function settingsChanged(version: ElementVersion | undefined, before: Placed, after: Placed): string | null {
  if (sameRecord(before.settings, after.settings)) return null
  if (!version) return 'settings'
  const settings = settingsOf(version)
  const changed = settings.filter(each => !sameRecord(at(before.settings, each.path), at(after.settings, each.path)))
  if (changed.length === 0) return 'settings'
  const stageOf = (path: string) => version.stages.findIndex(stage => stage.controls.includes(path) || Object.values(stage.pick?.slots ?? {}).some(slot => slot.includes(path)))
  if (changed.length === 1) {
    const only = changed[0]!
    const title = titleOf(only.control, only.path)
    // A title two settings share (each blob's and each path's "Seed 3") is said with its stage.
    const shared = settings.filter(each => titleOf(each.control, each.path) === title).length > 1
    const stage = version.stages[stageOf(only.path)]
    return shared && stage ? `${stage.title}, ${title.toLowerCase()}` : title
  }
  const stages = [...new Set(changed.map(each => stageOf(each.path)))].sort((a, b) => a - b)
  return stages.map(stage => version.stages[stage]?.title ?? 'settings').join(', ')
}

/** Cuts a name to what a round's name may hold. */
const fitted = (name: string): string => (name.length <= ROUND_NAME_MOST ? name : `${name.slice(0, ROUND_NAME_MOST - 1).trimEnd()}…`)

/** The name of a round holding `after`, saved from a draft that started from `before`. */
export function roundName(before: WorldRecord, after: WorldRecord, library: Library): string {
  const [labelsBefore, labelsAfter] = [labelsOf(before, library), labelsOf(after, library)]
  // The n-th of an element in one record is the n-th of it in the other: what is left over was added or removed.
  const taken = new Set<number>()
  const pairs: [number, number][] = []
  after.terrain.forEach((placed, a) => {
    const b = before.terrain.findIndex((each, i) => !taken.has(i) && each.element === placed.element)
    if (b < 0) return
    taken.add(b)
    pairs.push([b, a])
  })
  const paired = new Set(pairs.map(([, a]) => a))
  const added = after.terrain.map((_, a) => a).filter(a => !paired.has(a)).map(a => labelsAfter[a]!)
  const removed = before.terrain.map((_, b) => b).filter(b => !taken.has(b)).map(b => labelsBefore[b]!)

  const parts: string[] = []
  for (const [b, a] of pairs) {
    const [was, is] = [before.terrain[b]!, after.terrain[a]!]
    const label = labelsAfter[a]!
    if (was.version !== is.version) {
      parts.push(`${label} v${is.version}`)
      continue
    }
    const what = settingsChanged(versionIn(library, is), was, is)
    if (what) parts.push(`${label} · ${what}`)
  }
  if (added.length) parts.push(`${listed(added)} added`)
  if (removed.length) parts.push(`${listed(removed)} removed`)
  const order = pairs.map(([b]) => b)
  if (order.some((b, i) => i > 0 && b < order[i - 1]!)) parts.push('Terrain order')
  return fitted(parts.length ? parts.join('; ') : 'No changes')
}

/** The name of the round that keeps a draft before another round is opened: "Before opening “First whole dunes”". */
export function beforeOpening(name: string): string {
  const room = ROUND_NAME_MOST - 'Before opening “”'.length
  return `Before opening “${name.length <= room ? name : `${name.slice(0, room - 1).trimEnd()}…`}”`
}
