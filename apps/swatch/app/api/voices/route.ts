/* Keeps a voice in @brgv/voice's voices.json, under its name: a new name adds a voice, a name already there replaces
   that voice's settings. Only while swatch runs in development beside the packages, which is where the
   file is; elsewhere the voice's page downloads the voice instead. It writes that one file and nothing else. */
import { existsSync, lstatSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { NAME, checkVoice } from '@brgv/voice/voices'

const BOOK = path.resolve(process.cwd(), '../../packages/voice/voices.json'), MAX = 20000
const here = () => process.env.NODE_ENV === 'development' && existsSync(BOOK) && lstatSync(BOOK).isFile()

export async function POST(request: Request) {
  if (!here()) return Response.json({ error: 'Voices are kept only where swatch runs in development, beside its packages.' }, { status: 404 })
  // Only swatch's own page may keep one: another website cannot send this origin, nor this type without asking.
  if (request.headers.get('origin') !== new URL(request.url).origin || !/^application\/json\b/.test(request.headers.get('content-type') ?? ''))
    return Response.json({ error: 'Only swatch’s own page can keep a voice here.' }, { status: 403 })
  const text = await request.text()
  if (text.length > MAX) return Response.json({ error: 'That is too big for a voice.' }, { status: 413 })
  let sent: { name?: unknown; voice?: unknown } | null = null
  try { sent = JSON.parse(text) } catch {}
  const name = typeof sent?.name === 'string' ? sent.name : ''
  if (!sent || !NAME.test(name)) return Response.json({ error: 'A voice’s name is lower case letters, digits and dashes, beginning with a letter.' }, { status: 400 })
  if (!sent.voice || typeof sent.voice !== 'object') return Response.json({ error: 'That is not a voice.' }, { status: 400 })
  try {
    const book = JSON.parse(readFileSync(BOOK, 'utf8')) as Record<string, { says?: string; group?: string; voice?: unknown }>
    const was = Object.hasOwn(book, name) ? book[name] : undefined
    book[name] = { group: was?.group ?? 'Kept', says: was?.says ?? `A voice kept on ${new Date().toISOString().slice(0, 10)}.`, voice: checkVoice(sent.voice) }
    writeFileSync(BOOK, JSON.stringify(book, null, 2) + '\n')
    return Response.json({ name, replaced: !!was }, { status: was ? 200 : 201 })
  } catch (e) {
    console.error((e as Error).message)
    return Response.json({ error: 'The voices file could not be written to.' }, { status: 500 })
  }
}
