/* Runs docker compose for the server's containers, with the untracked .env (made first if it is not there, unless
   the database already exists). After `up`, it says where the server answers, and whether tailscale serve forwards
   https to it from Bhargav's other devices; it never changes Tailscale itself.

     node scripts/compose.ts up      build, start, and wait until both containers are healthy
     node scripts/compose.ts down    stop and remove the containers; the named volumes, and so the data, stay
     node scripts/compose.ts <any>   anything else docker compose takes, such as ps, logs -f, restart */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { ENV, SERVER, makeEnv } from './env.ts'
import { LOCAL, SERVE, serving, tsName } from './tailscale.ts'

const fail = (problem: string): never => {
  console.error(problem)
  process.exit(1)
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
const args = command === 'up' ? ['up', '-d', '--build', '--wait', ...rest] : [command, ...rest]
const run = spawnSync('docker', ['compose', '--project-directory', SERVER, '--env-file', ENV, ...args], { stdio: 'inherit' })

if (run.status === 0 && command === 'up') {
  console.log(`\nbrgv.io's server answers at ${LOCAL} on this Mac.`)
  const name = tsName()
  const hosts = (readEnv().BRGV_HOSTS ?? '').split(',').map(each => each.trim().toLowerCase())
  if (!name) console.log('Tailscale is not running here, or has no ts.net name: other devices cannot reach the server.')
  else {
    if (serving(name)) console.log(`Other devices on Tailscale reach it at https://${name}, through tailscale serve.`)
    else console.log(`tailscale serve does not forward to it yet. To let other devices reach it at https://${name}, run on this Mac:\n  ${SERVE}`)
    if (!hosts.includes(name)) console.log(`${ENV} does not list ${name} in BRGV_HOSTS, so the server refuses calls through tailscale serve: add it, then run up again.`)
  }
}
process.exit(run.status ?? 1)
