/* A server for one test file: its own fresh database on the test Postgres, its own picture folder, the real
   library, and a clock that moves one second a call, so "newest first" never ties. Every answer a test gets is held
   to its function's own answer schema here, so no test can pass on an answer the menu does not allow. */
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import pg from 'pg'
import { CALLER_HEADER, functionNamed, routeOf } from '@brgv/api'
import { createApp } from '../src/app.ts'
import { HOSTS, ORIGINS } from '../src/config.ts'
import { Database, migrate } from '../src/database.ts'
import { LIBRARY } from '../src/library/library.ts'
import { DUNES_V1 as DUNES, SKY_V1 as SKY } from '@brgv/motifs'
import { FolderPictures } from '../src/pictures.ts'

export const OWNER = 'Bhargav'
export const AGENT = 'Claude Code'
export const STARTED = new Date('2026-12-11T08:00:00.000Z')

const admin = async work => {
  const client = new pg.Client({ connectionString: process.env.BRGV_TEST_DATABASE_URL })
  await client.connect()
  try {
    return await work(client)
  } finally {
    await client.end()
  }
}

/** Drops a test database made by freshDatabase. */
export const dropDatabase = url => admin(client => client.query(`drop database if exists ${new URL(url).pathname.slice(1)} with (force)`))

/** A fresh database on the test Postgres, by its address. */
export async function freshDatabase() {
  const base = process.env.BRGV_TEST_DATABASE_URL
  if (!base) throw new Error('The tests need a Postgres: run them with pnpm --filter server test, which starts one.')
  const name = `brgv_test_${randomBytes(6).toString('hex')}`
  await admin(client => client.query(`create database ${name}`))
  const url = new URL(base)
  url.pathname = `/${name}`
  return url.toString()
}

export async function startServer({ database: given, library = LIBRARY } = {}) {
  const url = given ? undefined : await freshDatabase()
  const database = given ?? new Database(url)
  if (!given) await migrate(database)
  const folder = await mkdtemp(join(tmpdir(), 'brgv-pictures-'))
  const pictures = new FolderPictures(folder)
  let clock = Date.parse('2026-12-11T09:00:00.000Z')
  const now = () => new Date((clock += 1000))
  const app = await createApp({ database, pictures, library, started: STARTED, now }, { hosts: HOSTS, origins: ORIGINS }, { quiet: true })
  await app.listen(0, '127.0.0.1')
  const port = app.getHttpServer().address().port
  const base = `http://127.0.0.1:${port}`

  /** Calls a function as the menu says: POST at its route, the arguments as JSON, the caller's label in its header. */
  async function call(name, args, { as = OWNER } = {}) {
    const f = functionNamed(name)
    assert.ok(f, `${name} is on the menu`)
    const response = await fetch(base + routeOf(f), {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(as === null ? {} : { [CALLER_HEADER]: as }) },
      body: args === undefined ? undefined : JSON.stringify(args),
    })
    const body = await response.json()
    const fits = f.answer.safeParse(body)
    assert.ok(fits.success, `${name}'s answer fits the menu: ${JSON.stringify(body)}`)
    assert.equal(response.status === 200, body.ok, `${name} answers 200 exactly when ok: ${response.status} ${JSON.stringify(body)}`)
    return { status: response.status, body }
  }

  /** A raw HTTP call, for what fetch will not send (another Host) and what is not on the menu. */
  function raw(path, { method = 'POST', headers = {}, body } = {}) {
    return new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, path, method, headers }, res => {
        let text = ''
        res.setEncoding('utf8')
        res.on('data', chunk => (text += chunk))
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: text ? JSON.parse(text) : undefined }))
      })
      req.on('error', reject)
      req.end(body)
    })
  }

  return {
    base, call, raw, database, pictures, folder,
    close: async () => {
      await app.close()
      await rm(folder, { recursive: true, force: true })
      if (given) return
      await database.close()
      await dropDatabase(url)
    },
  }
}

/** A record of `world` with Dunes v1 and Sky v1 at their defaults, changed by `change`. */
export const recordOf = (world, change = settings => settings) => ({
  format: 1,
  world,
  terrain: [
    { element: 'dunes', version: 1, settings: change(structuredClone(DUNES.defaults)) },
    { element: 'sky', version: 1, settings: structuredClone(SKY.defaults) },
  ],
})

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0])

/** A picture as it travels: the bytes start as a PNG's (or a JPEG's) do, and `n` makes each one different. */
export const png = (n = 1) => ({ type: 'image/png', data: Buffer.concat([PNG, Buffer.from(`picture ${n}`)]).toString('base64') })
export const jpeg = (n = 1) => ({ type: 'image/jpeg', data: Buffer.concat([JPEG, Buffer.from(`picture ${n}`)]).toString('base64') })

/** A round for `rounds_save`, with a fresh id. */
export const roundOf = (world, more = {}) => ({ world, id: randomUUID(), name: 'Dunes · Blobs', step: 'terrain', from: null, record: recordOf(world), ...more })
