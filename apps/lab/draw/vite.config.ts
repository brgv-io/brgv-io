import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// The bare drawing page, built on its own into `draw/dist`: brgv.io's server serves those files at /draw/, and its
// still renderer opens them in the headless shell. It needs only the drawing (loom, @brgv/world, motifs' library), so
// it builds without the rest of the lab. Asset paths are relative, so the files load from wherever they are served.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 2048 },
  clearScreen: false,
})
