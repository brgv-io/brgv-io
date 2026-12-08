/* item choices: writes one component's choices in thread's COMPONENTS, and nothing else. */
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { controlsFor, fieldsOf, type Docs } from '@brgv/item'
import { entryText, sameChoices, writeChoices } from '../choices.ts'
import type { Choice, Choices } from '../declaration.ts'
import { fromTop, loadComponents, readDocs, type ComponentEntry, type ComponentsTable, type Garden } from '../garden.ts'
import { choiceOf } from '../read.ts'
import { choiceProblems, demoProblems, playgroundProblems } from '../rules.ts'

/** A component's choices now, in the form `item choices` takes them. */
export function choicesNow(entry: ComponentEntry): Record<string, Choice> {
  const pairs = Object.entries(entry.choices ?? {})
  const data = Object.fromEntries(pairs.map(([key, choice]) => [key, choice.value]))
  const controls = controlsFor(data, Object.fromEntries(pairs.map(([key, choice]) => [key, choice.control])))
  return Object.fromEntries(fieldsOf(controls).map(field => [field.path, choiceOf(field) as Choice]))
}

export async function choices({ component, choices: wanted }: { package: 'thread'; component: string; choices: Choices }, garden: Garden) {
  const file = fromTop(garden, garden.components)
  const table = await loadComponents(garden.components)
  const entry = Object.hasOwn(table, component) ? table[component] : undefined
  if (!entry) return { ok: false, problems: [`thread has no component "${component}": brgv item list thread lists them, as component/<name>.`] }
  const docs = readDocs(garden)
  const refused = choiceProblems(entry.name, wanted, docs[`component/${component}`])
  if (refused.length) return { ok: false, problems: refused }

  const source = readFileSync(garden.components, 'utf8')
  const now = choicesNow(entry)
  if (sameChoices(now, wanted)) return { ok: true, changed: false, file, wrote: entryText(source, component), next: nextStep(garden, entry, component, wanted, docs) }

  const written = writeChoices(source, component, wanted, now)
  // Read it back before it lands: the line gives exactly these choices, and every other line is as it was.
  const temp = join(garden.src, `.components.brgv-${process.pid}.ts`)
  writeFileSync(temp, written.source, { flag: 'wx' })
  try {
    const wrong = readBack(table, await loadComponents(temp), component, wanted)
    if (wrong.length) return { ok: false, problems: wrong }
    renameSync(temp, garden.components)
  } finally {
    rmSync(temp, { force: true })
  }
  return { ok: true, changed: true, file, wrote: written.entry, ...(written.warnings.length ? { warnings: written.warnings } : {}), next: nextStep(garden, entry, component, wanted, docs) }
}

/** What differs from what was meant, once the new file is loaded. */
function readBack(before: ComponentsTable, after: ComponentsTable, component: string, wanted: Choices): string[] {
  const wrong: string[] = []
  if (Object.keys(before).join() !== Object.keys(after).join()) wrong.push('Writing the choices would change which components there are, or their order; nothing was written.')
  for (const [key, entry] of Object.entries(before)) {
    const now = after[key]
    if (!now) continue
    const meant = key === component ? wanted : choicesNow(entry)
    const same = now.name === entry.name && now.group === entry.group && now.says === entry.says && sameChoices(choicesNow(now), meant)
    if (!same) wrong.push(`Writing the choices would change ${entry.name}'s line in a way not asked for; nothing was written.`)
  }
  return wrong
}

/** What to do next: the demo takes the choices yet, or it does not. */
function nextStep(garden: Garden, entry: ComponentEntry, component: string, wanted: Choices, docs: Readonly<Record<string, Docs>>) {
  const keys = Object.keys(wanted)
  const doc = docs[`component/${component}`]
  const file = join(garden.demos, `${component}.tsx`)
  const shown = { name: entry.name, file: fromTop(garden, file), code: readFileSync(file, 'utf8'), choices: wanted, parts: doc?.parts ?? [] }
  const todo = [...(demoProblems(shown).length ? [`give it ${keys.join(' and ')} as props`] : []), ...(playgroundProblems(shown).length ? ['leave out its Playground (the choices replace it)'] : [])]
  if (todo.length === 0) return keys.length ? `Its demo already takes ${keys.join(' and ')}. Check it with brgv check thread.` : 'Check it with brgv check thread.'
  return `Its demo does not follow the choices yet: ${todo.join(' and ')} with brgv demo write thread ${component}.`
}
