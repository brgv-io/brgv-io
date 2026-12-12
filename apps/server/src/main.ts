/* Starts brgv.io's server: reads its settings, reaches the database and brings its shape up to date, readies the
   picture folder, checks the library, then answers. In its container it listens on every address inside the
   container, and compose.yaml publishes it only on the Mac's localhost and its Tailscale address (W-031). */
import { migrate, reach, Database } from './database.ts'
import { createApp } from './app.ts'
import { readConfig } from './config.ts'
import { LIBRARY } from './library/library.ts'
import { FolderPictures } from './pictures.ts'
import { httpRenderer } from './renderer.ts'
import { Stills } from './stills.ts'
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

const now = () => new Date()
const stills = new Stills({ database, pictures, library: LIBRARY, now, renderer: httpRenderer(config.renderer), folder: config.draw, page: config.drawPage })
const app = await createApp({ database, pictures, library: LIBRARY, stills, started: new Date(), now }, config)
await app.listen(config.port, config.listen)
console.log(`brgv.io's server answers on ${config.listen}:${config.port}, for calls addressed to ${config.hosts.join(', ')}.`)
console.log(stills.drawing
  ? `Stills are drawn by the renderer at ${config.renderer}, which opens this server's drawing page at ${config.drawPage}.`
  : `Stills cannot be drawn: the drawing page is not built in ${config.draw} (pnpm --filter lab draw).`)
// Rounds saved while the renderer was away get their stills now.
void stills.catchUp().catch((error: unknown) => console.error(`The waiting rounds' stills could not be looked up: ${(error as Error).message}`))

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, async () => {
    console.log(`Stopping, on ${signal}.`)
    stills.close()
    await app.close()
    await database.close()
    process.exit(0)
  })
}
