/* Starts brgv.io's server: reads its settings, reaches the database and brings its shape up to date, readies the
   picture folder, checks the library, then answers. In its container it listens on every address inside the
   container, and compose.yaml publishes it only on the Mac's localhost and its Tailscale address (W-031). */
import { migrate, reach, Database } from './database.ts'
import { createApp } from './app.ts'
import { readConfig } from './config.ts'
import { LIBRARY } from './library/library.ts'
import { FolderPictures } from './pictures.ts'
import { libraryProblems } from '@brgv/world'

const fail = (problems: readonly string[]): never => {
  console.error(`brgv.io's server cannot start:\n${problems.map(problem => `  ${problem}`).join('\n')}`)
  process.exit(1)
}

const read = readConfig(process.env)
if (!read.ok) fail(read.problems)
const { config } = read as Extract<typeof read, { ok: true }>

const library = libraryProblems(LIBRARY)
if (library.length) fail(['Its library breaks the element contract:', ...library])

const database = new Database(config.databaseUrl)
try {
  await reach(database)
  const steps = await migrate(database)
  if (steps) console.log(`The database's shape is up to date: ${steps} step${steps === 1 ? '' : 's'} run.`)
} catch (error) {
  fail([`The database cannot be reached or brought up to date: ${(error as Error).message}`])
}

const pictures = new FolderPictures(config.pictures)
const folder = await pictures.problems()
if (folder.length) fail(folder)

const app = await createApp({ database, pictures, library: LIBRARY, started: new Date(), now: () => new Date() }, config)
await app.listen(config.port, config.listen)
console.log(`brgv.io's server answers on ${config.listen}:${config.port}, for calls addressed to ${config.hosts.join(', ')}.`)

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, async () => {
    console.log(`Stopping, on ${signal}.`)
    await app.close()
    await database.close()
    process.exit(0)
  })
}
