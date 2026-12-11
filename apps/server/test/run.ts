/* Runs the server's tests against a real Postgres. Given BRGV_TEST_DATABASE_URL (a Postgres a test may make
   databases on), it uses that. Otherwise it starts a throwaway Postgres in Docker on a free port of localhost, with
   its data in memory, runs the tests, and removes that container: nothing it made is left behind. */
import { execFileSync, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

export const POSTGRES = 'postgres:18.7-alpine'

const here = import.meta.dirname
const files = readdirSync(here).filter(file => file.endsWith('.test.mjs')).sort().map(file => join(here, file))
const docker = (...args: string[]) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

let url = process.env.BRGV_TEST_DATABASE_URL
let container: string | undefined
const removeContainer = () => {
  if (container) spawnSync('docker', ['rm', '-f', container], { stdio: 'ignore' })
  container = undefined
}

if (!url) {
  const password = randomBytes(16).toString('hex')
  container = `brgv-server-test-${randomBytes(4).toString('hex')}`
  docker('run', '-d', '--rm', '--name', container, '-e', `POSTGRES_PASSWORD=${password}`, '-p', '127.0.0.1::5432', '--tmpfs', '/var/lib/postgresql', POSTGRES)
  // While it starts, Postgres answers only inside the container; once it answers on TCP there, it is ready.
  const until = Date.now() + 60_000
  while (spawnSync('docker', ['exec', container, 'pg_isready', '-q', '-h', '127.0.0.1', '-U', 'postgres']).status !== 0) {
    if (Date.now() > until) {
      removeContainer()
      throw new Error('The test Postgres did not start within a minute.')
    }
    await new Promise(resolve => setTimeout(resolve, 300))
  }
  const port = docker('port', container, '5432/tcp').split('\n')[0]!.split(':').at(-1)
  url = `postgres://postgres:${password}@127.0.0.1:${port}/postgres`
}

// Ctrl-C reaches the tests too; this process waits for them, then removes the container.
process.on('SIGINT', () => {})
const run = spawnSync(process.execPath, ['--test', ...process.argv.slice(2), ...files], { stdio: 'inherit', env: { ...process.env, BRGV_TEST_DATABASE_URL: url } })
removeContainer()
process.exit(run.status ?? 1)
