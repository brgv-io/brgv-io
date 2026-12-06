// Writes the kit's logo files in assets/: the engine draws them from the brand kit's settings (src/kit.ts).
import { writeFileSync } from 'node:fs'
import { kitFiles } from '../src/kit.ts'

for (const [file, svg] of Object.entries(kitFiles())) writeFileSync(new URL(`../assets/${file}`, import.meta.url), svg)
