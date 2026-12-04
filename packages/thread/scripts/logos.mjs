// Writes the logo files in assets/ from @brgv/logo: the engine draws them from the brand kit's settings.
import { writeFileSync } from 'node:fs'
import { kitFiles } from '@brgv/logo/kit'

for (const [file, svg] of Object.entries(kitFiles())) writeFileSync(new URL(`../assets/${file}`, import.meta.url), svg)
