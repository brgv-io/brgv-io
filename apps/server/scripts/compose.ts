/* Runs docker compose for the server's containers, with what compose.yaml needs: the untracked .env (made first if it
   is not there), and the Mac mini's Tailscale address, read from .env or from the tailscale command at start, never
   written into the repository.

     node scripts/compose.ts up      build, start, and wait until both containers are healthy
     node scripts/compose.ts down    stop and remove the containers; the named volumes, and so the data, stay
     node scripts/compose.ts <any>   anything else docker compose takes, such as ps, logs -f, restart */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { ENV, SERVER, makeEnv } from './env.ts'
import { isTailscaleAddress } from '../src/config.ts'

const fail = (problem: string): never => {
  console.error(problem)
  process.exit(1)
}

const TAILSCALE = ['tailscale', '/Applications/Tailscale.app/Contents/MacOS/Tailscale']

/** The Mac mini's Tailscale address: from .env if it is given there, else from the tailscale command. */
function tailscaleAddress(env: Readonly<Record<string, string>>): string {
  const given = env.BRGV_TAILSCALE_ADDRESS
  if (given) return isTailscaleAddress(given) ? given : fail(`BRGV_TAILSCALE_ADDRESS in ${ENV} is ${given}, which is not a Tailscale address (100.64.0.0/10).`)
  for (const command of TAILSCALE) {
    try {
      const address = execFileSync(command, ['ip', '-4'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n')[0]!
      if (isTailscaleAddress(address)) return address
    } catch {}
  }
  return fail('The Tailscale address could not be read: is Tailscale running and signed in? The server answers only on localhost and Tailscale, so it does not start without it.')
}

const readEnv = (): Record<string, string> =>
  Object.fromEntries(readFileSync(ENV, 'utf8').split('\n').flatMap(line => {
    const at = line.indexOf('=')
    return line.startsWith('#') || at < 1 ? [] : [[line.slice(0, at).trim(), line.slice(at + 1).trim().replace(/^(["'])(.*)\1$/, '$2')]]
  }))

const [command = 'ps', ...rest] = process.argv.slice(2)
// The database keeps the password it was first made with: a new .env beside an existing database would lock the
// server out of it.
const volumeExists = spawnSync('docker', ['volume', 'inspect', 'brgv-database'], { stdio: 'ignore' }).status === 0
if (!existsSync(ENV) && volumeExists) fail(`${ENV} is missing, and the database (the volume brgv-database) already exists with the password of another .env. Copy that .env here, from the checkout the server was first started from; a new password would lock the server out of its database.`)
if (makeEnv()) console.log(`Made ${ENV}, with a new database password. It is not in git: keep it.`)
if (!existsSync(ENV)) fail(`${ENV} is missing.`)
const env = readEnv()
const address = tailscaleAddress(env)
const args = command === 'up' ? ['up', '-d', '--build', '--wait', ...rest] : [command, ...rest]
const run = spawnSync('docker', ['compose', '--project-directory', SERVER, '--env-file', ENV, ...args], { stdio: 'inherit', env: { ...process.env, BRGV_TAILSCALE_ADDRESS: address } })
if (run.status === 0 && command === 'up') {
  console.log(`\nbrgv.io's server answers at http://127.0.0.1:3300 on this Mac, and at http://${address}:3300 on Tailscale.`)
}
process.exit(run.status ?? 1)
