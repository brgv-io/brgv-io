// The bare drawing page (draw/): what brgv.io's still renderer opens. It is drawn on the GPU by hand (the server's
// README, "Stills and the renderer"); here, what it promises without one.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import config from '../draw/vite.config.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the drawing page loads only its own files, calls no one, and has nothing to press', () => {
  const page = read('../draw/index.html')
  assert.match(page, /<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none';/)
  assert.doesNotMatch(page, /<(button|input|select|textarea|a)\b/)
  assert.match(page, /<script type="module" src="\.\/draw\.ts"><\/script>/)
})

test('it is built on its own into draw/dist, with relative paths, where the server serves it from', () => {
  assert.equal(config.base, './')
  assert.equal(config.build.outDir, 'dist')
  assert.match(config.root, /\/apps\/lab\/draw\/?$/)
  assert.equal(JSON.parse(read('../package.json')).scripts.draw, 'vite build --config draw/vite.config.ts')
})

test('it says it is ready with its numbers, and draws one record at a time', () => {
  const code = read('../draw/draw.ts')
  assert.match(code, /window\.brgvDraw = /)
  assert.match(code, /numbers: \{ triangles: world\.triangles, buildMs: round\(world\.buildMs\), frameMs: round\(frameMs\) \}/)
  assert.match(code, /drawWorld\(stage, record, LIBRARY/)
})
