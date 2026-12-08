import path from 'node:path'
import type { NextConfig } from 'next'

// The @brgv packages ship TypeScript source; Next.js compiles them with the app.
const root = path.join(__dirname, '../..')

const config: NextConfig = {
  transpilePackages: ['@brgv/item', '@brgv/logo', '@brgv/thread'],
  outputFileTracingRoot: root,
  turbopack: { root },
  devIndicators: false,
}

export default config
