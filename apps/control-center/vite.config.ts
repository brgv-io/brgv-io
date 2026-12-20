import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The control center's own page: Home, and every lab's screens inside it. The @brgv packages and the labs ship
// TypeScript source from the workspace; Vite compiles them with the page as its own files. `tauri dev` loads the dev
// server at this port, the lab's own port before, so the window keeps what it kept on this device and brgv.io's server
// keeps answering it; once packaged, the window loads the built files in `dist`. Asset paths are relative, so they load
// from wherever the app keeps them.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  // three's WebGPU renderer and its node materials, which the World Building Lab draws with, use top-level await and
  // modern syntax, which the WebKit the window draws with (Safari 26 and up, on the Mac and the iPhone) runs as it is.
  // Its chunks are large, but the app loads them from disk, so their size costs little.
  build: { target: 'es2022', chunkSizeWarningLimit: 1024 },
  worker: { format: 'es' },
  // three's addons, such as the OrbitControls the 3D views move by (loom's `controlView`), import plain `three`. The
  // views draw with `three/webgpu`, which holds all of it, so plain `three` is that too: one copy of three, not two.
  resolve: { alias: [{ find: /^three$/, replacement: 'three/webgpu' }] },
  server: { port: 3200, strictPort: true },
  clearScreen: false,
})
