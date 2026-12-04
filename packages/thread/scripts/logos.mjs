// Writes the logo files in assets/ from @brgv/logo: the engine draws them from the brand kit's settings. It reaches the
// engine by path, because @brgv/logo builds on thread's item contract and a dependency back would make a loop.
import { writeFileSync } from 'node:fs'
import { kitFiles } from '../../logo/src/kit.ts'

for (const [file, svg] of Object.entries(kitFiles())) writeFileSync(new URL(`../assets/${file}`, import.meta.url), svg)
