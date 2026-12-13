/* Pictures on their way to the server and back. A picture goes up as its bytes in base64 with its kind; one the server
   keeps is read once by its name, which never changes what it names, and kept for the rest of the session. */
import { useEffect, useState } from 'react'
import { PICTURE_MOST, PICTURE_TYPES, show, type Picture, type PictureType } from '@brgv/api/pictures'
import { call, PICTURE_WAIT } from './server/index.ts'

const KINDS = Object.keys(PICTURE_TYPES) as PictureType[]
const isKind = (type: string): type is PictureType => (KINDS as string[]).includes(type)

/** What the add-pictures field accepts. */
export const ACCEPT = KINDS.join(',')

/** A file as a picture to send, or why it can't be one. */
export async function pictureOf(file: File): Promise<{ ok: true; picture: Picture } | { ok: false; problem: string }> {
  if (!isKind(file.type)) return { ok: false, problem: `${file.name} is not a PNG, JPEG or WebP picture, so it can't be a reference.` }
  if (file.size > PICTURE_MOST) return { ok: false, problem: `${file.name} is over ${PICTURE_MOST / 1024 / 1024} MB, the most a picture may weigh.` }
  const url = await new Promise<string>((done, failed) => {
    const reader = new FileReader()
    reader.onload = () => done(String(reader.result))
    reader.onerror = () => failed(reader.error)
    reader.readAsDataURL(file)
  })
  return { ok: true, picture: { type: file.type, data: url.slice(url.indexOf(',') + 1) } }
}

/** The pictures among what was dropped or chosen. */
export const filesOf = (list: FileList | null | undefined): File[] => [...(list ?? [])]

const shown = new Map<string, Promise<string | null>>()

/** A stored picture, by its name, as an address an image can show: undefined while it loads, null when it can't. */
export function usePicture(name: string | null | undefined): string | null | undefined {
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    if (!name) return setUrl(null)
    let gone = false
    setUrl(undefined)
    let loading = shown.get(name)
    if (!loading) {
      loading = call(show, { name }, PICTURE_WAIT).then(answer => (answer.ok ? `data:${answer.picture.type};base64,${answer.picture.data}` : null))
      // A picture that could not be read now may be read later, when the server is back.
      loading.then(found => void (found === null && shown.delete(name)))
      shown.set(name, loading)
    }
    loading.then(found => void (!gone && setUrl(found)))
    return () => void (gone = true)
  }, [name])
  return url
}
