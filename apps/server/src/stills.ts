/* Stills (W-029): pictures of a world, drawn by the one renderer on the Mac mini's GPU (`renderer.ts`). The server
   asks it for one picture at a time, and keeps each picture it gets with what it was drawn from: the same record,
   seen the same way, by the same drawing page, is drawn once and answered from what is kept after that. A round
   saved without a still, as an agent's is, gets its top-view still here after it is saved; if the renderer cannot
   be reached, the round keeps waiting for it, and it is drawn once the renderer is back (W-032). A round the renderer
   answers it cannot draw goes to the back of the line, and after a few tries is set aside until the server starts
   again, so the rounds behind it are drawn. An element in progress is drawn by the same renderer, in the same line,
   from the code an agent sent; its picture is answered and not kept. */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import express, { type NextFunction, type Request, type Response } from 'express'
import type { Numbers, View } from '@brgv/api/stills'
import { convert, stack, type Library, type WorldRecord } from '@brgv/world'
import type { Database } from './database.ts'
import { bytesOf, type Kept, type PictureStore } from './pictures.ts'
import { Refused, refused, STATUS } from './refusal.ts'
import { NotNow, STILL_SIZE, buildOf, type DrawCall, type ElementToDraw, type Renderer } from './renderer.ts'

/** A still: the picture and what the renderer measured while drawing it. */
export interface Still {
  readonly picture: Kept
  readonly numbers: Numbers
}

/** An element in progress, drawn: the picture, its numbers, and what the drawing page said while it drew. */
export interface ElementStill extends Still {
  readonly said: readonly string[]
}

/** What a drawing is of: a record seen one way, or an element in progress. */
type Of = { readonly record: WorldRecord; readonly view: View } | { readonly element: ElementToDraw }

export interface StillsOptions {
  readonly database: Database
  readonly pictures: PictureStore
  readonly library: Library
  readonly now: () => Date
  /** The renderer, or none: then nothing is drawn, and a still is refused. */
  readonly renderer?: Renderer
  /** The built drawing page: its folder, which the server serves at /draw/, and where the renderer opens it. */
  readonly folder: string
  readonly page: string
  /** How long a round whose still could not be drawn waits before it is tried again, in milliseconds. */
  readonly retryMs?: number
  /** Where it says what it did with a round's still. */
  readonly say?: (line: string) => void
}

/** How many times the renderer may answer that it cannot draw a round's record before the round is set aside. */
const TRIES = 3

/** The renderer answered, and could not draw this record. */
class NotDrawn extends Refused {}

/** Plain data with its keys in order, so the same record always reads the same. */
export const canonical = (value: unknown): unknown =>
  Array.isArray(value) ? value.map(canonical) : value !== null && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical((value as Record<string, unknown>)[key])])) : value

export class Stills {
  readonly #o: StillsOptions
  /** The drawing page's build (`buildOf`), as the server starts; undefined when it is not built. A still is kept under
   * the build that drew it, and the renderer is told to draw with that build. */
  readonly drawing: string | undefined
  #queue: Promise<unknown> = Promise.resolve()
  /** Rounds whose still is still to be drawn, by id, in the order they are tried. */
  readonly #later = new Set<string>()
  /** How many times the renderer has answered that it cannot draw a waiting round. */
  readonly #tries = new Map<string, number>()
  /** Rounds the renderer could not draw in TRIES tries: set aside until the server starts again. */
  readonly #aside = new Set<string>()
  #working = false
  #retry: NodeJS.Timeout | undefined

  constructor(options: StillsOptions) {
    this.#o = options
    const index = join(options.folder, 'index.html')
    this.drawing = existsSync(index) ? buildOf(readFileSync(index)) : undefined
  }

  get folder() {
    return this.#o.folder
  }

  /** What a still is kept under: the drawing page, the picture's size, the record and the view. */
  keyOf(record: WorldRecord, view: View): string {
    return createHash('sha256').update(JSON.stringify(canonical({ drawing: this.drawing, size: STILL_SIZE, record, view }))).digest('hex')
  }

  /** A record's still, seen one way: the one kept, or one drawn now, in its turn. The record is held to the check,
   * and the view to the record, first; a refusal is thrown. */
  async still(record: unknown, view: View): Promise<Still> {
    const checked = this.#checked(record, view)
    const key = this.keyOf(checked, view)
    return (await this.#kept(key)) ?? this.#inTurn(() => this.#draw(key, checked, view))
  }

  /** An element in progress, drawn now, in its turn, from its code and a value for each of its controls. The picture
   * is answered and not kept. Code the page cannot load or draw is refused as the code's own failure. */
  element(element: ElementToDraw): Promise<ElementStill> {
    return this.#inTurn(async () => {
      const { picture, numbers, said } = await this.#ask({ element }, problems => new Refused(STATUS.failsCheck, problems))
      return { picture, numbers, said }
    })
  }

  /** A round was saved without a still: its top-view still is drawn after it, in its turn. */
  roundSaved(id: string) {
    if (!this.#o.renderer || this.#aside.has(id)) return
    this.#later.add(id)
    void this.#work()
  }

  /** Every round still waiting for its still, oldest first: at start. */
  async catchUp() {
    if (!this.#o.renderer) return
    const rows = await this.#o.database.query<{ id: string }>('select id from rounds where still is null order by seq')
    for (const row of rows.rows) this.#later.add(row.id)
    await this.#work()
  }

  close() {
    clearTimeout(this.#retry)
    this.#later.clear()
  }

  /** The record in today's shape once it passes the check, with the view one it has; or the check's sentences. */
  #checked(record: unknown, view: View): WorldRecord {
    const stacked = stack(record, this.#o.library, view.kind === 'element' ? { at: view.at, stage: view.stage } : undefined)
    if (!stacked.ok) throw new Refused(STATUS.failsCheck, stacked.problems)
    return stacked.record
  }

  async #kept(key: string): Promise<Still | undefined> {
    const row = (await this.#o.database.query<{ picture: string; numbers: Numbers }>('select picture, numbers from stills where key = $1', [key])).rows[0]
    const picture = row && (await this.#o.pictures.read(row.picture))
    return row && picture ? { picture, numbers: row.numbers } : undefined
  }

  /** One drawing at a time, in the order they were asked for. */
  #inTurn<T>(work: () => Promise<T>): Promise<T> {
    const done = this.#queue.then(work)
    this.#queue = done.catch(() => undefined)
    return done
  }

  /** Draws a still, in its turn: unless the one before it drew the same. */
  async #draw(key: string, record: WorldRecord, view: View): Promise<Still> {
    const kept = await this.#kept(key)
    if (kept) return kept
    const drew = await this.#ask({ record, view }, problems => new NotDrawn(STATUS.down, problems))
    const picture = await this.#o.pictures.keep(drew.picture)
    await this.#o.database.query(
      'insert into stills (key, drawing, picture, numbers, drawn_at) values ($1, $2, $3, $4, $5) on conflict (key) do nothing',
      [key, drew.drawing, picture, JSON.stringify(drew.numbers), this.#o.now()],
    )
    return { picture: drew.picture, numbers: drew.numbers }
  }

  /** Asks the renderer for one picture, and reads it. A refusal is thrown: that nothing can be drawn now, or, as
   * `notDrawn` makes it, that the renderer answered it cannot draw this. */
  async #ask(what: Of, notDrawn: (problems: readonly string[]) => Refused): Promise<ElementStill & { readonly drawing: string }> {
    const { renderer, page } = this.#o
    if (!this.drawing) throw refused(STATUS.down, `This server cannot draw stills: its drawing page is not built in ${this.#o.folder} (pnpm --filter lab draw).`)
    if (!renderer) throw refused(STATUS.down, 'This server has no still renderer to draw with.')
    let drew
    try {
      drew = await renderer.draw({ page, build: this.drawing, ...what } as DrawCall)
    } catch (error) {
      if (error instanceof NotNow) throw new Refused(STATUS.down, error.problems)
      throw refused(STATUS.down, `The still renderer cannot be reached at ${renderer.address} (${(error as Error).message}). It runs on the Mac mini beside the server: node apps/server/renderer/main.ts. Asking again once it runs is safe.`)
    }
    if (!drew.ok) throw notDrawn(drew.problems)
    const read = bytesOf(drew.picture, "The renderer's picture")
    if (!read.ok) throw refused(STATUS.down, read.problem)
    return { picture: read.kept, numbers: drew.numbers, said: drew.said ?? [], drawing: this.drawing }
  }

  /** Draws the waiting rounds' stills, one after another. When the renderer is away, every round waits in its place,
   * and they are tried again later. A round the renderer answers it cannot draw goes to the back of the line, and after
   * TRIES tries is set aside; once every round waiting has been refused so, they are tried again later. */
  async #work() {
    if (this.#working) return
    this.#working = true
    try {
      for (;;) {
        const id = this.#later.values().next().value
        if (id === undefined) return
        try {
          await this.#roundStill(id)
          this.#later.delete(id)
          this.#tries.delete(id)
        } catch (error) {
          if (!(error instanceof NotDrawn)) {
            this.#say(`A round's still waits: ${(error as Error).message}`)
            return this.#again()
          }
          const tries = (this.#tries.get(id) ?? 0) + 1
          this.#later.delete(id)
          if (tries < TRIES) {
            this.#tries.set(id, tries)
            this.#later.add(id)
            this.#say(`The round ${id}'s still could not be drawn, in ${tries} of ${TRIES} tries: ${error.message}`)
          } else {
            this.#tries.delete(id)
            this.#aside.add(id)
            this.#say(`The round ${id}'s still could not be drawn in ${TRIES} tries, so it is set aside until the server starts again: ${error.message}`)
          }
          if ([...this.#later].every(waiting => this.#tries.has(waiting))) return this.#again()
        }
      }
    } finally {
      this.#working = false
    }
  }

  /** Tries the waiting rounds again in a while. */
  #again() {
    clearTimeout(this.#retry)
    this.#retry = setTimeout(() => void this.#work(), this.#o.retryMs ?? 60_000)
    this.#retry.unref()
  }

  /** One round's top-view still, drawn and given to the round, which takes it once. A round that has one, or whose
   * record cannot be drawn, is let go. */
  async #roundStill(id: string) {
    const q = this.#o.database
    const row = (await q.query<{ world: string; record: unknown; still: string | null }>('select world, record, still from rounds where id = $1', [id])).rows[0]
    if (!row || row.still) return
    const converted = convert(row.record)
    const view: View = { kind: 'top' }
    let record: WorldRecord
    try {
      if (!converted.ok) throw new Refused(STATUS.failsCheck, converted.problems)
      record = this.#checked(converted.record, view)
    } catch (error) {
      return this.#say(`The round ${id} of ${row.world} gets no still: ${(error as Error).message}`)
    }
    const key = this.keyOf(record, view)
    const still = await this.#inTurn(() => this.#draw(key, record, view))
    const name = await this.#o.pictures.keep(still.picture)
    await q.query('update rounds set still = $2 where id = $1 and still is null', [id, name])
    this.#say(`The round ${id} of ${row.world} has its still, ${name}.`)
  }

  #say(line: string) {
    ;(this.#o.say ?? console.log)(line)
  }
}

/** The built drawing page, served at /draw/ for the renderer to open: its files only, read-only. */
export function drawPage(folder: string) {
  const serve = express.static(folder, { index: 'index.html', dotfiles: 'ignore', fallthrough: true })
  return (request: Request, response: Response, next: NextFunction) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return next()
    serve(request, response, () => {
      response.status(STATUS.notFound).json({ ok: false, problems: [existsSync(join(folder, 'index.html')) ? `The drawing page has no file ${request.originalUrl}.` : 'The drawing page is not built: pnpm --filter lab draw builds it.'] })
    })
  }
}
