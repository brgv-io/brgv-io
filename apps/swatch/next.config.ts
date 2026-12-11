import path from 'node:path'
import type { NextConfig } from 'next'

// The @brgv packages ship TypeScript source; Next.js compiles them with the app.
// The repository's top is the root, where the one pnpm workspace keeps the installed packages.
const root = path.join(__dirname, '../..')

const config: NextConfig = {
  transpilePackages: ['@brgv/agents', '@brgv/cards', '@brgv/cli', '@brgv/item', '@brgv/logo', '@brgv/loom', '@brgv/motifs', '@brgv/thread', '@brgv/world'],
  outputFileTracingRoot: root,
  turbopack: { root },
  devIndicators: false,
}

export default config
