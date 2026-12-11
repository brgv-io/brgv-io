/* The library as this package sees it: a list of element versions, handed in by whoever has it (motifs holds the
   real one). Every version of an element stays in the list from v1 to its latest: whole, or pruned to its name and
   its conversion step (W-021, W-032). */
import { z } from 'zod'
import { LAYERS, PLACES, elementProblems, isPruned, labelOf, type ElementVersion, type Layer, type Place, type Pruned } from './element.ts'
import { ELEMENT_ID } from './record.ts'

export type Library = readonly (ElementVersion | Pruned)[]

/** One version of one element, whole or pruned, if the library has it. */
export const find = (library: Library, id: string, version: number): ElementVersion | Pruned | undefined => library.find(each => each.id === id && each.version === version)

/** Every version the library has of one element, oldest first. */
export const versionsOf = (library: Library, id: string): (ElementVersion | Pruned)[] => library.filter(each => each.id === id).sort((a, b) => a.version - b.version)

/** What is wrong with a library, in sentences: a version that breaks the element contract, one there twice, a gap
 * in an element's versions, a latest version that is pruned, or a pruned one that lost its conversion step. */
export function libraryProblems(library: Library): string[] {
  const found = library.flatMap(version => (isPruned(version) ? prunedProblems(version) : elementProblems(version)))
  const numbered = library.filter(version => Number.isInteger(version.version) && version.version >= 1)
  for (const id of new Set(numbered.map(version => version.id))) {
    const versions = versionsOf(numbered, id)
    const latest = versions.at(-1)!
    for (let n = 1; n <= latest.version; n++) {
      const those = versions.filter(version => version.version === n)
      const label = labelOf({ name: latest.name, version: n })
      if (those.length === 0) found.push(`${label} is missing from the library: every version up to the latest (v${latest.version}) stays in it, whole or pruned.`)
      if (those.length > 1) found.push(`${label} is in the library twice.`)
      for (const pruned of those.filter(isPruned)) {
        if (n > 1 && typeof pruned.from !== 'function') found.push(`${label} was pruned without its conversion step: pruning removes the drawing code and keeps that.`)
      }
    }
    if (isPruned(latest)) found.push(`${labelOf(latest)} is the latest and is pruned: the latest version of an element is never pruned.`)
  }
  return [...new Set(found)]
}

/** What is wrong with what is left of a pruned version: it still says who it is. */
function prunedProblems(pruned: Pruned): string[] {
  const named = typeof pruned.name === 'string' && pruned.name.trim() !== ''
  const numbered = Number.isInteger(pruned.version) && pruned.version >= 1
  const label = named && numbered ? labelOf(pruned) : `The pruned element "${String(pruned.id)}"`
  const found: string[] = []
  if (typeof pruned.id !== 'string' || !ELEMENT_ID.test(pruned.id)) found.push(`${label}: the id must be lower case words and dashes, such as dunes.`)
  if (!named) found.push(`${label}: the name is missing.`)
  if (!numbered) found.push(`${label}: the version must be a whole number, 1 or more.`)
  return found
}

const id = z.string().regex(ELEMENT_ID)
const version = z.number().int().min(1)

/** An element version as a list gives it, in plain values: what the server's `library` function answers with, and
 * what an agent reads to learn which settings there are. */
export const Listed = z.discriminatedUnion('pruned', [
  z.strictObject({
    id,
    name: z.string(),
    version,
    pruned: z.literal(false),
    says: z.string(),
    places: z.array(z.enum(Object.keys(PLACES) as [Place, ...Place[]])),
    needs: z.array(z.enum(Object.keys(LAYERS) as [Layer, ...Layer[]])),
    gives: z.array(z.enum(Object.keys(LAYERS) as [Layer, ...Layer[]])),
    stages: z.array(z.strictObject({
      value: z.string(),
      title: z.string(),
      says: z.string(),
      controls: z.array(z.string()),
      pick: z.strictObject({ title: z.string(), says: z.string(), slots: z.record(z.string(), z.array(z.string())) }).optional().meta({ description: 'When the stage sets the same few settings for each of several slots: for each slot, by its name, the settings that are its own. A record holds every slot\'s settings.' }),
    })),
    settings: z.record(z.string(), z.unknown()).meta({ description: 'Its settings as JSON Schema: each leaf with its title, its description and its range and step, or its list.' }),
    defaults: z.record(z.string(), z.unknown()).meta({ description: 'The settings a newly placed one starts with.' }),
  }).meta({ title: 'Element version' }),
  z.strictObject({ id, name: z.string(), version, pruned: z.literal(true) }).meta({ title: 'Pruned element version', description: 'A version whose drawing code is gone: a world can no longer be saved on it.' }),
]).meta({ description: 'One element version the library holds, whole or pruned.' })
export type Listed = z.infer<typeof Listed>

/** The library in plain values, element by element, each one's versions oldest first. */
export function listOf(library: Library): Listed[] {
  const ids = [...new Set(library.map(each => each.id))]
  return ids.flatMap(each => versionsOf(library, each)).map(each => {
    if (isPruned(each)) return { id: each.id, name: each.name, version: each.version, pruned: true as const }
    return {
      id: each.id,
      name: each.name,
      version: each.version,
      pruned: false as const,
      says: each.says,
      places: [...each.places],
      needs: [...each.needs],
      gives: [...each.gives],
      stages: each.stages.map(stage => ({
        value: stage.value,
        title: stage.title,
        says: stage.says,
        controls: [...stage.controls],
        ...(stage.pick ? { pick: { title: stage.pick.title, says: stage.pick.says, slots: Object.fromEntries(Object.entries(stage.pick.slots).map(([name, slot]) => [name, [...slot]])) } } : {}),
      })),
      settings: z.toJSONSchema(each.settings) as Record<string, unknown>,
      defaults: structuredClone(each.defaults) as Record<string, unknown>,
    }
  })
}
