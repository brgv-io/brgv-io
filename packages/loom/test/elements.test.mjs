import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three/webgpu'
import { MAX_TILT, THREE_QUARTER, covers, describe, lookOf, viewAt, inBorder, insideBorder, makeElement, makeMany, name, outline, threeQuarterView } from '../src/index.ts'

// loom has no elements of its own, so the tests use this 10 m slab with 1 m corners and a 0.1 m border.
const SLAB = {
  id: 'slab',
  name: 'Slab',
  says: 'A slab for the tests.',
  size: { x: 10, y: 10, z: 0.2 },
  shape: { kind: 'slab', cornerRadius: 1 },
  swatch: 'top',
  surface: { says: 'matte' },
  border: { width: 0.1 },
}
const COLOURS = { top: '#141414' }
const colourOf = role => COLOURS[role]
const area = points => points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + (p.x * q.y - q.x * p.y) / 2 }, 0)
const scene3d = () => ({ three: THREE, scene: new THREE.Scene() })
const round = v => +v.toFixed(6)

test('the package knows its name', () => {
  assert.equal(name, '@brgv/loom')
})

test('a slab\'s outline spans exactly its size, centred on 0, 0', () => {
  const points = outline(SLAB)
  const [xs, ys] = [points.map(p => p.x), points.map(p => p.y)]
  assert.deepEqual([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(round), [-5, 5, -5, 5])
  assert.ok(area(points) > 0, 'the outline is counter-clockwise')
})

test('a slab\'s corners are arcs of its corner radius', () => {
  const points = outline(SLAB)
  for (const p of points) {
    const [ax, ay] = [Math.abs(p.x), Math.abs(p.y)]
    if (ax > 4 + 1e-9 && ay > 4 + 1e-9) assert.ok(Math.abs(Math.hypot(ax - 4, ay - 4) - 1) < 1e-9, `(${p.x}, ${p.y}) lies on its corner arc`)
    if (Math.abs(ax - 5) < 1e-9) assert.ok(ay <= 4 + 1e-9, 'straight edges run from -4 to 4')
    if (Math.abs(ay - 5) < 1e-9) assert.ok(ax <= 4 + 1e-9, 'straight edges run from -4 to 4')
  }
  for (const [cx, cy] of [[5, 5], [5, -5], [-5, 5], [-5, -5]]) {
    assert.ok(!points.some(p => Math.hypot(p.x - cx, p.y - cy) < 0.41), `the corner at (${cx}, ${cy}) is cut`)
  }
  assert.ok(Math.abs(area(points) - (100 - (4 - Math.PI))) < 0.01, 'area is the square minus the four corner cut-outs')
  assert.equal(outline({ ...SLAB, shape: { kind: 'slab', cornerRadius: 0 } }).length, 4, 'radius 0 gives a plain rectangle')
})

test('a border is an even-width band inside the element\'s size', () => {
  const inner = insideBorder(SLAB)
  assert.deepEqual([inner.size.x, inner.size.y, inner.size.z].map(round), [9.8, 9.8, 0.2])
  assert.equal(round(inner.shape.cornerRadius), 0.9)
  assert.equal(inner.border, undefined)
  assert.ok(inBorder(SLAB, 4.95, 0) && inBorder(SLAB, 0, -4.95) && inBorder(SLAB, -4.99, 3) && inBorder(SLAB, 4.91, 0))
  assert.ok(!inBorder(SLAB, 4.89, 0) && !inBorder(SLAB, 0, 0), 'inside the band is not border')
  assert.ok(!inBorder(SLAB, 5.01, 0), 'outside the element is not border')
  const diagonal = d => [4 + d * Math.SQRT1_2, 4 + d * Math.SQRT1_2]
  assert.ok(inBorder(SLAB, ...diagonal(0.95)) && !inBorder(SLAB, ...diagonal(0.89)) && !inBorder(SLAB, ...diagonal(1.01)), 'the band keeps its width round a corner')
  const innerOutline = outline(inner)
  for (const p of outline(SLAB)) {
    const nearest = Math.min(...innerOutline.map(q => Math.hypot(p.x - q.x, p.y - q.y)))
    assert.ok(Math.abs(nearest - 0.1) < 0.002, `border width at (${p.x.toFixed(2)}, ${p.y.toFixed(2)}) is ${nearest.toFixed(4)} m`)
  }
  assert.ok(covers(SLAB, 4.95, 0) && covers(SLAB, 4.5, 0), 'the border does not change the footprint')
  const plain = { ...SLAB, border: undefined }
  assert.equal(insideBorder(plain), null)
  assert.ok(!inBorder(plain, 4.95, 0))
})

test('describe gives measures and look in one line', () => {
  assert.equal(describe(SLAB), '10 × 10 × 0.2 m, corner radius 1 m, matte, border 0.1 m')
  assert.equal(describe({ ...SLAB, border: undefined }), '10 × 10 × 0.2 m, corner radius 1 m, matte')
})

test('the three-quarter view frames the whole element from front left, above', () => {
  const view = threeQuarterView(SLAB, 50)
  const radius = Math.hypot(10, 10, 0.2) / 2
  const distance = Math.hypot(view.from.x - view.at.x, view.from.y - view.at.y, view.from.z - view.at.z)
  assert.ok(distance >= radius / Math.sin((25 * Math.PI) / 180), 'the bounding sphere fits the field of view')
  assert.deepEqual(view.at, { x: 0, y: 0, z: 0.1 }, 'aimed at the element\'s centre')
  assert.ok(view.from.z > SLAB.size.z && view.from.x < 0 && view.from.y < 0, 'camera is above, at negative x and y')
})

test('a bordered element is two meshes, full thickness, coloured and finished by its swatch\'s look', () => {
  const meshes = makeElement(scene3d(), SLAB, colourOf).object.children
  assert.deepEqual(meshes.map(m => m.name), ['slab', 'slab border'])
  for (const mesh of meshes) {
    mesh.geometry.computeBoundingBox()
    const b = mesh.geometry.boundingBox
    assert.deepEqual([b.min.z, b.max.z].map(round), [0, 0.2], `${mesh.name} spans z 0 to the thickness`)
    assert.equal(mesh.material.metalness, 0)
    assert.deepEqual(mesh.position.toArray(), [0, 0, 0], 'meshes sit at the origin')
  }
  const [face, band] = meshes
  const look = lookOf(COLOURS.top)
  assert.equal(`#${face.material.color.getHexString()}`, look.face.colour, 'the face is the swatch')
  assert.equal(`#${band.material.color.getHexString()}`, look.edge.colour, 'the border is the colour the look gives it')
  assert.deepEqual([face.material.roughness, band.material.roughness], [look.face.roughness, look.edge.roughness])
  const extent = m => [m.geometry.boundingBox.min.x, m.geometry.boundingBox.max.x, m.geometry.boundingBox.min.y, m.geometry.boundingBox.max.y].map(round)
  assert.deepEqual(extent(face), [-4.9, 4.9, -4.9, 4.9], 'inner face')
  assert.deepEqual(extent(band), [-5, 5, -5, 5], 'border band')
})

test('an element without a border is one mesh', () => {
  assert.deepEqual(makeElement(scene3d(), { ...SLAB, border: undefined }, colourOf).object.children.map(m => m.name), ['slab'])
})

test('makeMany makes one instanced mesh per part, one instance per position', () => {
  const positions = [{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, { x: 0, y: 10, z: 0 }]
  const meshes = makeMany(scene3d(), SLAB, positions, colourOf).object.children
  assert.equal(meshes.length, 2)
  const matrix = new THREE.Matrix4()
  for (const mesh of meshes) {
    assert.equal(mesh.count, 3)
    positions.forEach((p, i) => {
      mesh.getMatrixAt(i, matrix)
      assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(matrix).toArray(), [p.x, p.y, p.z])
    })
  }
})

test('dispose removes the object from the scene', () => {
  const s = scene3d()
  for (const drawn of [makeElement(s, SLAB, colourOf), makeMany(s, SLAB, [{ x: 0, y: 0, z: 0 }], colourOf)]) {
    s.scene.add(drawn.object)
    drawn.dispose()
    assert.equal(drawn.object.parent, null)
  }
})

test('any angle frames the whole element at the same distance; the tilt stops short of straight over or under', () => {
  const base = threeQuarterView(SLAB, 50)
  const span = v => Math.hypot(v.from.x - v.at.x, v.from.y - v.at.y, v.from.z - v.at.z)
  for (const angle of [{ turn: 0, tilt: 0 }, { turn: 2, tilt: -1 }, { turn: -3, tilt: 1.2 }]) {
    assert.ok(Math.abs(span(viewAt(SLAB, 50, angle)) - span(base)) < 1e-9)
  }
  const under = viewAt(SLAB, 50, { turn: 0, tilt: -Math.PI })
  assert.ok(under.from.z < 0, 'it can be seen from underneath')
  assert.ok(Math.abs(Math.asin((under.from.z - under.at.z) / span(under)) + MAX_TILT) < 1e-9, 'held at the most tilt')
  assert.deepEqual(viewAt(SLAB, 50, THREE_QUARTER), base)
})

test('a border glows by its glow, in the look\'s glow colour; the face never glows', () => {
  const [face, band] = makeElement(scene3d(), { ...SLAB, border: { width: 0.1, glow: 0.4 } }, colourOf).object.children
  assert.equal(`#${band.material.emissive.getHexString()}`, lookOf(COLOURS.top).glow)
  assert.equal(band.material.emissiveIntensity, 0.4)
  assert.equal(face.material.emissive.getHex(), 0)
  const [, plain] = makeElement(scene3d(), SLAB, colourOf).object.children
  assert.equal(plain.material.emissiveIntensity, 0, 'no glow when not said')
})
