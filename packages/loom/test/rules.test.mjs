import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PACKAGES = fileURLToPath(new URL('../../', import.meta.url))
const files = dir => readdirSync(dir).flatMap(f => statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)])
const sourceOf = pkg => Object.fromEntries(files(join(PACKAGES, pkg, 'src')).map(f => [f.slice(PACKAGES.length), readFileSync(f, 'utf8')]))
const uncommented = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1')
const loom = sourceOf('loom')

test('no colour values in loom or motifs: elements name roles only', () => {
  for (const [file, text] of Object.entries({ ...loom, ...sourceOf('motifs') })) {
    assert.doesNotMatch(text, /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i, `${file} writes a colour`)
    assert.doesNotMatch(text, /\b0x[0-9a-f]{6}\b/i, `${file} writes a colour`)
    assert.doesNotMatch(text, /\b(rgba?|hsla?|oklch)\(/i, `${file} writes a colour`)
  }
})

test('three.js is imported only by openStage, and the drawer uses the stage\'s copy', () => {
  const imports = Object.entries(loom).flatMap(([file, text]) =>
    [...uncommented(text).matchAll(/^\s*import\s+(?!type\b)[^\n]*from\s+'(three[^']*)'|(?<!typeof )\bimport\('(three[^']*)'\)(?!\.)/gm)].map(m => `${file} ${m[1] ?? m[2]}`))
  assert.deepEqual(imports, ['loom/src/stage.ts three/webgpu', 'loom/src/stage.ts three/addons/tsl/display/BloomNode.js', 'loom/src/stage.ts three/addons/tsl/display/SMAANode.js', 'loom/src/stage.ts three/addons/controls/OrbitControls.js'])
  assert.match(uncommented(loom['loom/src/make.ts']), /const THREE = scene\.three/)
  assert.match(uncommented(loom['loom/src/light.ts']), /const THREE = scene\.three/)
})

test('no raw WebGL or hand-written shaders', () => {
  for (const [file, text] of Object.entries(loom)) {
    const code = uncommented(text)
    assert.doesNotMatch(code, /getContext\(/, `${file} calls getContext`)
    assert.doesNotMatch(code, /\bgl\.(draw|bind|use|create|buffer|vertex)[A-Z]/, `${file} uses raw WebGL`)
    assert.doesNotMatch(code, /\b(vertexShader|fragmentShader|gl_Position|gl_FragColor)\b/, `${file} has a hand-written shader`)
  }
})

test('only the stage touches the camera, and the drawer never transforms geometry', () => {
  for (const [file, text] of Object.entries(loom).filter(([f]) => !f.endsWith('stage.ts'))) {
    const code = uncommented(text)
    assert.doesNotMatch(code, /\bcamera\b/, `${file} touches the camera`)
    assert.doesNotMatch(code, /\.(translate|rotate[XYZ]?|scale)\(/, `${file} transforms geometry after building it`)
  }
})
