#!/usr/bin/env node
/* The brgv command. Its answer goes to stdout, and its exit code says how it went (see `Code` in run.ts). */
import { run } from './run.ts'

/** stdin's text when something is written to it; nothing when it is a terminal. Read only when an argument is missing. */
async function stdin(): Promise<string | undefined> {
  if (process.stdin.isTTY) return undefined
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString('utf8')
}

// `brgv` alone, typed by a person in a terminal, opens the app. Arguments, pipes and the gate get the commands.
if (process.argv.length === 2 && process.stdin.isTTY && process.stdout.isTTY) {
  const { startApp } = await import('./app/app.ts')
  startApp()
} else await command()

async function command() {
  const outcome = await run(process.argv.slice(2), { stdin })
  // A reader that stops early, such as head, closes the pipe: that is not a failure of the command.
  process.stdout.on('error', error => {
    if ((error as NodeJS.ErrnoException).code !== 'EPIPE') throw error
  })
  process.stdout.write(`${outcome.out}\n`)
  process.exitCode = outcome.code
}
