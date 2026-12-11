/* The pictures the server keeps: references and stills, private (W-018). They sit behind one interface,
   `PictureStore`, so the folder here can become S3 if the server moves to AWS (W-024, W-028); nothing else in the
   server knows where a picture lives. A picture is named from its own bytes (W-026's menu), so keeping one twice
   keeps it once, and a picture never changes under its name. Nothing is deleted. */
import { createHash, randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PICTURE_TYPES, type Picture, type PictureType } from '@brgv/api/pictures'
import { PICTURE_NAME } from '@brgv/world'

/** A picture as the server holds it: its kind and its bytes. */
export interface Kept {
  readonly type: PictureType
  readonly bytes: Buffer
}

/** Where pictures are kept. */
export interface PictureStore {
  /** Keeps a picture and answers with its name. Keeping one that is already kept changes nothing. */
  keep(picture: Kept): Promise<string>
  /** A kept picture, by its name, or undefined when none has that name. */
  read(name: string): Promise<Kept | undefined>
  /** What stops it keeping pictures now, in sentences: empty when it can. */
  problems(): Promise<string[]>
}

const TYPE_OF: Readonly<Record<string, PictureType>> = Object.fromEntries(Object.entries(PICTURE_TYPES).map(([type, ending]) => [ending, type as PictureType]))

/** A picture's name: the SHA-256 of its bytes in hex, then its kind's ending. */
export const nameOf = (picture: Kept): string => `${createHash('sha256').update(picture.bytes).digest('hex')}.${PICTURE_TYPES[picture.type]}`

/** What the first bytes of each kind of picture are. */
const STARTS: Readonly<Record<PictureType, (bytes: Buffer) => boolean>> = {
  'image/png': bytes => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': bytes => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  'image/webp': bytes => bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP',
}
const SAID: Readonly<Record<PictureType, string>> = { 'image/png': 'a PNG', 'image/jpeg': 'a JPEG', 'image/webp': 'a WebP' }

/** A picture as it travelled (base64, with its kind), as bytes: or why it is not the kind it says. */
export function bytesOf(picture: Picture, what = 'The picture'): { readonly ok: true; readonly kept: Kept } | { readonly ok: false; readonly problem: string } {
  const bytes = Buffer.from(picture.data, 'base64')
  if (!STARTS[picture.type](bytes)) return { ok: false, problem: `${what} says it is ${SAID[picture.type]}, and its bytes are not ${SAID[picture.type]}'s.` }
  return { ok: true, kept: { type: picture.type, bytes } }
}

/** A picture as it travels out. */
export const pictureOf = (kept: Kept): Picture => ({ type: kept.type, data: kept.bytes.toString('base64') })

/** The pictures in a folder on disk: each under its name, in a folder named by the name's first two characters, so
 * no one folder grows too large. */
export class FolderPictures implements PictureStore {
  readonly #root: string

  constructor(root: string) {
    this.#root = root
  }

  #path(name: string): string {
    if (!PICTURE_NAME.test(name)) throw new Error(`"${name}" is not a picture's name.`)
    return join(this.#root, name.slice(0, 2), name)
  }

  async keep(picture: Kept): Promise<string> {
    const name = nameOf(picture)
    const path = this.#path(name)
    if (await exists(path)) return name
    await mkdir(join(this.#root, name.slice(0, 2)), { recursive: true })
    // Written beside it, then moved into place in one step, so a picture is never seen half written.
    const part = `${path}.${randomBytes(6).toString('hex')}.part`
    await writeFile(part, picture.bytes, { flag: 'wx' })
    await rename(part, path)
    return name
  }

  async read(name: string): Promise<Kept | undefined> {
    if (!PICTURE_NAME.test(name)) return undefined
    try {
      return { type: TYPE_OF[name.split('.').at(-1)!]!, bytes: await readFile(this.#path(name)) }
    } catch (error) {
      if ((error as { code?: string }).code === 'ENOENT') return undefined
      throw error
    }
  }

  async problems(): Promise<string[]> {
    try {
      await mkdir(this.#root, { recursive: true })
      await access(this.#root, constants.R_OK | constants.W_OK)
      return []
    } catch (error) {
      return [`The picture folder cannot be written to: ${(error as Error).message}.`]
    }
  }
}

const exists = (path: string) => access(path).then(() => true, () => false)
