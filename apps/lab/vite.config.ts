import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The @brgv packages ship TypeScript source from the workspace; Vite compiles them with the lab as its own files.
// The control center loads the dev server at this port while it is built (`tauri dev`), and the built files in `dist`
// once it is packaged. Asset paths are relative, so the built files load from wherever the app keeps them.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  // three's WebGPU renderer and its node materials use top-level await and modern syntax, which the WebKit the control
  // center draws with (Safari 26 and up, on the Mac and the iPhone) runs as it is. Its chunks are large, but the
  // control center loads them from disk, so their size costs little.
  build: { target: 'es2022', chunkSizeWarningLimit: 1024 },
  worker: { format: 'es' },
  server: { port: 3200, strictPort: true },
  clearScreen: false,
})
