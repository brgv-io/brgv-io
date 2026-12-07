/* item list and item show on the checkout. */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fromTop, loadThread, readDocs, type Garden } from '../garden.ts'
import { itemList, itemShow } from '../read.ts'

export async function list(_args: { package: 'thread' }, garden: Garden) {
  return itemList(await loadThread(garden))
}

export async function show({ id }: { package: 'thread'; id: string }, garden: Garden) {
  const pkg = await loadThread(garden)
  const component = id.match(/^component\/([a-z0-9-]+)$/)?.[1]
  const file = component && join(garden.demos, `${component}.tsx`)
  const demo = file && existsSync(file) ? { file: fromTop(garden, file), code: readFileSync(file, 'utf8') } : undefined
  return itemShow(pkg, readDocs(garden), id, demo)
}
