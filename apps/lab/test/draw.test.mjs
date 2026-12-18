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
  assert.match(page, /script-src 'self' blob:;/, 'the one code it runs that is not its own is an element in progress\'s, handed to it as text')
  assert.doesNotMatch(page, /unsafe-eval|https?:/)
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

test("every file of the lab the drawing page is built from goes into the server's image, which builds it", () => {
  const shared = [...read('../draw/draw.ts').matchAll(/from '\.\.\/(src\/[^']+)'/g)].map(found => found[1])
  assert.deepEqual(shared, ['src/frame/bounds.ts', 'src/kit/code.ts'])
  const taken = read('../../server/Dockerfile.dockerignore').split('\n')
  for (const file of shared) {
    assert.ok(taken.includes(`!apps/lab/${file}`), `apps/server/Dockerfile.dockerignore takes apps/lab/${file}`)
    // What a shared file needs beyond types, it must find in the image too: the packages, never more of the lab.
    for (const [, from] of read(`../${file}`).matchAll(/^import (?!type )[^\n]* from '([^']+)'/gm)) assert.match(from, /^@brgv\//, `${file} imports ${from}`)
  }
})

test('it draws an element in progress alone, as its page in the lab does, and says what was said while it drew', () => {
  const code = read('../draw/draw.ts')
  assert.match(code, /from '\.\.\/src\/kit\/code\.ts'/, 'the code is loaded and held as the lab\'s page does')
  assert.match(code, /viewOf\(boundsOf\(stage, made\), FIELD_OF_VIEW, THREE_QUARTER\)/, 'and looked at from where the page first shows it')
  assert.match(code, /numbers: \{ triangles, buildMs: round\(buildMs\), frameMs: round\(frameMs\) \}, backend: stage\.backend, said \}/)
  assert.ok(code.indexOf('viewOf(boundsOf(stage, made)') < code.indexOf('dress(stage, made.object'), 'it is measured before it is dressed in its family')
  assert.match(code, /say\(drawn\.ok \? 'drawn' : 'ready'\)/, 'code that cannot be drawn leaves the page ready for the next picture')
})
