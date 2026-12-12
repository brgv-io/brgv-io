/* Makes apps/server/.env, the server's untracked secrets, with a new random database password and the Mac mini's
   ts.net name, read from the tailscale command. It never replaces one that exists: the database keeps the password
   it was first made with, so a new one would lock the server out. */
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tsName } from './tailscale.ts'

export const SERVER = join(import.meta.dirname, '..')
export const ENV = join(SERVER, '.env')

export function makeEnv(): boolean {
  if (existsSync(ENV)) return false
  const example = readFileSync(join(SERVER, '.env.example'), 'utf8')
  const password = randomBytes(32).toString('hex')
  const made = example.replace(/^BRGV_DATABASE_PASSWORD=$/m, `BRGV_DATABASE_PASSWORD=${password}`).replace(/^BRGV_HOSTS=$/m, `BRGV_HOSTS=${tsName() ?? ''}`)
  writeFileSync(ENV, made, { mode: 0o600, flag: 'wx' })
  return true
}

if (import.meta.main) {
  console.log(makeEnv() ? `Made ${ENV}, with a new database password. It is not in git: keep it.` : `${ENV} is there already, and is left as it is.`)
}
