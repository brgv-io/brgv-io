import { writeFileSync } from 'node:fs'
import { css } from '../src/css.ts'

writeFileSync(new URL('../src/tokens.css', import.meta.url), css())
