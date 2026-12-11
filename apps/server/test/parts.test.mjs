/* The parts that need no database: the picture folder, the settings, and the host a call is addressed to. */
import assert from 'node:assert/strict'
import { mkdtemp, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { hostOf } from '../src/app.ts'
import { HOSTS, ORIGINS, PORT, isTailscaleAddress, readConfig } from '../src/config.ts'
import { FolderPictures, bytesOf, nameOf } from '../src/pictures.ts'
import { jpeg, png } from './server.mjs'

test('the picture folder keeps a picture under its name, once, and reads it back', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'brgv-pictures-'))
  const pictures = new FolderPictures(folder)
  const read = bytesOf(png(1))
  assert.ok(read.ok)
  const name = await pictures.keep(read.kept)
  assert.equal(name, nameOf(read.kept))
  assert.equal(await pictures.keep(read.kept), name)
  assert.deepEqual(await readdir(join(folder, name.slice(0, 2))), [name], 'kept once, with nothing half written beside it')
  assert.deepEqual(await pictures.read(name), read.kept)
  assert.equal(await pictures.read(`${'f'.repeat(64)}.png`), undefined)
  assert.equal(await pictures.read('../../secret.png'), undefined)
  assert.deepEqual(await pictures.problems(), [])
})

test('a picture must be the kind it says', () => {
  assert.ok(bytesOf(jpeg(1)).ok)
  assert.deepEqual(bytesOf({ type: 'image/webp', data: png(1).data }, 'The still'), { ok: false, problem: "The still says it is a WebP, and its bytes are not a WebP's." })
  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')])
  assert.ok(bytesOf({ type: 'image/webp', data: webp.toString('base64') }).ok)
})

test('the settings: a database and a picture folder are needed, and the rest have defaults', () => {
  const read = readConfig({ BRGV_DATABASE_URL: 'postgres://brgv:x@brgv-postgres:5432/brgv', BRGV_PICTURES: '/var/lib/brgv/pictures', HOME: '/Users/someone' })
  assert.ok(read.ok)
  assert.deepEqual(read.config, { databaseUrl: 'postgres://brgv:x@brgv-postgres:5432/brgv', pictures: '/var/lib/brgv/pictures', listen: '127.0.0.1', port: PORT, hosts: HOSTS, origins: ORIGINS })
  const tailscale = readConfig({ BRGV_DATABASE_URL: 'postgres://a', BRGV_PICTURES: '/p', BRGV_TAILSCALE_ADDRESS: '100.100.1.2', BRGV_HOSTS: 'mac-mini.example.ts.net', BRGV_LISTEN: '0.0.0.0' })
  assert.deepEqual(tailscale.config.hosts, [...HOSTS, '100.100.1.2', 'mac-mini.example.ts.net'])
  assert.equal(tailscale.config.listen, '0.0.0.0')
  const wrong = readConfig({ BRGV_PICTURES: 'pictures', BRGV_TAILSCALE_ADDRESS: '192.168.1.20' })
  assert.deepEqual(wrong, { ok: false, problems: ['The setting BRGV_DATABASE_URL is missing.', 'The setting BRGV_PICTURES must be the picture folder, as a full path.', 'The setting BRGV_TAILSCALE_ADDRESS must be a Tailscale address, in 100.64.0.0/10.'] })
})

test('a Tailscale address is in 100.64.0.0/10, and a host is read without its port', () => {
  assert.deepEqual(['100.64.0.1', '100.127.255.254', '100.63.0.1', '100.128.0.1', '192.168.1.2', 'fd7a::1'].map(isTailscaleAddress), [true, true, false, false, false, false])
  assert.deepEqual(['localhost:3300', 'LOCALHOST', '[::1]:3300', '100.100.1.2:3300', undefined].map(hostOf), ['localhost', 'localhost', '::1', '100.100.1.2', undefined])
})

test('the health check in compose.yaml calls with the label the log leaves out', async () => {
  const { readFile } = await import('node:fs/promises')
  const { HEALTH_CHECK } = await import('../src/app.ts')
  assert.match(await readFile(new URL('../compose.yaml', import.meta.url), 'utf8'), new RegExp(`'x-brgv-caller':'${HEALTH_CHECK}'`))
})
