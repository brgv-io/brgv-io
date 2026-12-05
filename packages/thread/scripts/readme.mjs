// Writes the README's colour table from tokens.ts, so the values are written in one place.
import { readFileSync, writeFileSync } from 'node:fs'
import { withColourTable } from '../src/readme.ts'

const README = new URL('../README.md', import.meta.url)
writeFileSync(README, withColourTable(readFileSync(README, 'utf8')))
