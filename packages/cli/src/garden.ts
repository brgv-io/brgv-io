/* Where the checkout is, and how the command reads it. Node only. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Control, Docs, Package } from '@brgv/item'

/** The checkout the command works on: the repository's top, and thread in it. */
export interface Garden {
  readonly root: string
  readonly thread: string
  readonly src: string
  readonly components: string
  readonly docs: string
  readonly demos: string
}

/** The repository this command is part of. */
export const ROOT = fileURLToPath(new URL('../../../', import.meta.url))

/** The checkout at `root`. `BRGV_ROOT` points the command at another checkout, which its own tests use. */
export function gardenAt(root = process.env.BRGV_ROOT || ROOT): Garden {
  const thread = join(root, 'packages', 'thread')
  const src = join(thread, 'src')
  return { root, thread, src, components: join(src, 'components.ts'), docs: join(src, 'docs.json'), demos: join(src, 'demos') }
}

/** A file's path from the repository's top, as answers give it. */
export const fromTop = (garden: Garden, file: string) => file.slice(garden.root.length).replace(/^\/+/, '')

let loads = 0

/** Imports a module of the checkout as the file is now, never a copy this process loaded before. */
export const loadFresh = <T>(file: string): Promise<T> => import(`${pathToFileURL(file).href}?brgv=${++loads}`)

/** thread as a package in the item contract. */
export const loadThread = (garden: Garden): Promise<Package> => import(pathToFileURL(join(garden.src, 'index.ts')).href)

/** A component's line in `COMPONENTS`, as the code makes it. */
export interface ComponentEntry {
  readonly name: string
  readonly group: string
  readonly says: string
  readonly choices?: Readonly<Record<string, { readonly value: string | number; readonly control: Control }>>
}

export type ComponentsTable = Readonly<Record<string, ComponentEntry>>

export const loadComponents = async (file: string): Promise<ComponentsTable> => (await loadFresh<{ COMPONENTS: ComponentsTable }>(file)).COMPONENTS

export const readDocs = (garden: Garden): Readonly<Record<string, Docs>> => JSON.parse(readFileSync(garden.docs, 'utf8'))
