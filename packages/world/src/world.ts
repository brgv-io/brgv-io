/* The world itself, apart from its record: its id, its Brief, and the steps it is built in (W-012). The Brief is
   saved straight to the server and is not in the record (W-014); it is here so the record, the menu and a shipped
   version all mean the same thing by it. Nothing here reads a file, so it runs in a browser as well as in Node. */
import { z } from 'zod'

/** A world's id: lower case words and dashes. */
export const WORLD_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/
/** The most characters a world's id holds. */
export const WORLD_ID_MOST = 64

export const WorldId = z.string()
  .regex(WORLD_ID, { error: 'must be lower case words and dashes, such as salt-flats.' })
  .max(WORLD_ID_MOST)
  .meta({ description: "The world's id, such as dunes or salt-flats: made from its first name, and never changed." })

/** Letters that have no accent to lose, as an id spells them. */
const SPELLED: Readonly<Record<string, string>> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', ł: 'l', þ: 'th', ı: 'i' }

/** The id a world gets from its first name: "Salt flats" gives `salt-flats`. Letters lose their accents, and
 * whatever is not a letter (a to z) or a digit becomes one dash. A name with no letter or digit gives '', which is
 * not an id: such a name cannot start a world. The id never changes, even when the world is renamed (W-012). */
export function worldIdFrom(name: string): string {
  const plain = name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[ßæœøđðłþı]/g, letter => SPELLED[letter]!)
  const words = plain.replace(/[^a-z0-9]+/g, '-')
  return words.slice(0, WORLD_ID_MOST).replace(/^-+|-+$/g, '')
}

/** The name of a picture the server keeps in its picture folder: a reference or a still. The server makes it from
 * the picture's own bytes (their SHA-256, in hex) and its kind, so the same picture always has the same name, and
 * a picture never changes under its name. */
export const PICTURE_NAME = /^[a-f0-9]{64}\.(png|jpg|webp)$/
export const PictureName = z.string()
  .regex(PICTURE_NAME, { error: 'must be a picture\'s name: 64 hex characters, then .png, .jpg or .webp.' })
  .meta({ description: "A stored picture's name: the SHA-256 of its bytes in hex, then .png, .jpg or .webp." })

/** The most characters a world's name and its description hold. */
export const NAME_MOST = 80
export const DESCRIPTION_MOST = 4000

/** A name is trimmed, then must not be empty. JSON Schema cannot trim, so the pattern says the same there: something
 * in it is not a space. */
export const SOME_WORDS = /\S/

/** A world's Brief (W-012, W-014): what it is called, what it is for, and its reference pictures by name. */
export const Brief = z.strictObject({
  name: z.string().trim().min(1).max(NAME_MOST).regex(SOME_WORDS, { error: 'must not be empty.' }).meta({ description: 'What the world is called, such as Dunes. It can change; the id made from the first name cannot.' }),
  description: z.string().max(DESCRIPTION_MOST).meta({ description: 'What the world is for, in plain words. Its first line is what a list shows.' }),
  references: z.array(PictureName)
    .refine(names => new Set(names).size === names.length, { error: 'must not list a picture twice.' })
    .meta({ description: 'Its reference pictures, by name, in the order they were added, each once.', uniqueItems: true }),
}).meta({ title: 'Brief', description: "A world's Brief: its name, its description and its reference pictures." })
export type Brief = z.infer<typeof Brief>

/** The first line of a description: what a list of worlds shows under each name. */
export const firstLine = (description: string): string => description.trim().split(/\r?\n/)[0]!.trim()

/** The steps a world is built in, in order. Only the first two are built so far (W-033); the others are named so a
 * world can say how far it is. */
export const STEPS = [
  { value: 'brief', title: 'Brief', says: 'What the world is for: its name, its description and its reference pictures.' },
  { value: 'terrain', title: 'Terrain', says: 'The land: a stack of elements that build it, one after another.' },
  { value: 'stations', title: 'Stations', says: 'The points on the land where things stand.' },
  { value: 'path', title: 'Path', says: 'The way between the stations.' },
  { value: 'camera', title: 'Camera', says: 'The arrival, a shot for each station, and the ride.' },
] as const

export type StepName = (typeof STEPS)[number]['value']
export const STEP_NAMES = STEPS.map(step => step.value) as [StepName, ...StepName[]]

/** How far a world is, as a list shows it: "Step 2 of 5 · Terrain". A step this code does not know, as a newer
 * server may name one, is shown by its name alone. */
export function stepLine(step: StepName): string {
  const at = STEPS.findIndex(each => each.value === step)
  return at < 0 ? String(step) : `Step ${at + 1} of ${STEPS.length} · ${STEPS[at]!.title}`
}
