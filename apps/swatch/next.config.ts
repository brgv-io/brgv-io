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
  // Other hosts that may load the dev server's scripts, such as a tailnet name another machine opens it by:
  // a comma-separated DEV_ORIGINS, kept out of the code because the name is private.
  allowedDevOrigins: process.env.DEV_ORIGINS?.split(',').filter(Boolean),
}

export default config
