// The families every element can be drawn in (W-039): what each takes, and the paint put on and taken off a real
// element, without a GPU. What each looks like is judged by eye, on an element's page.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as three from 'three/webgpu'
import * as TSL from 'three/tsl'
import { FAMILIES, PAINT_LIGHT, dress, familyLook, familyOf } from '../src/index.ts'

const scene = { three: { ...three, TSL }, scene: new three.Scene() }
const colourOf = role => ({ 'world-ground': 'black', 'tile-white': 'white', violet: 'violet' })[role] ?? role

/** An element of every kind of mesh: its own colour, colours by vertex and by instance, two materials, one inside out. */
function element() {
  const object = new three.Group()
  const mesh = (geometry, material) => {
    const made = new three.Mesh(geometry, material)
    object.add(made)
    return made
  }
  mesh(new three.BoxGeometry(1, 1, 0.2), new three.MeshStandardNodeMaterial({ color: 'green' }))
  const ball = mesh(new three.SphereGeometry(0.3, 24, 16), new three.MeshStandardNodeMaterial({ color: 'red', side: three.DoubleSide, flatShading: true }))
  ball.position.z = 0.7
  const tinted = mesh(new three.PlaneGeometry(1, 1), new three.MeshBasicNodeMaterial({ vertexColors: true }))
  tinted.geometry.setAttribute('color', new three.BufferAttribute(new Float32Array(12).fill(0.5), 3))
  mesh(new three.BoxGeometry(0.1, 0.1, 0.1), Array.from({ length: 6 }, () => new three.MeshStandardNodeMaterial()))
  const many = new three.InstancedMesh(new three.ConeGeometry(0.1, 0.2, 12), new three.MeshStandardNodeMaterial(), 3)
  for (let i = 0; i < 3; i++) {
    many.setMatrixAt(i, new three.Matrix4().makeTranslation(i / 4, 0, 1))
    many.setColorAt(i, new three.Color('blue'))
  }
  object.add(many)
  return object
}
const meshesOf = object => {
  const found = []
  object.traverse(each => each.isMesh && found.push(each))
  return found
}
const lookOf = family => familyLook({ family }).look

test('there are five families, the first is the one an element starts in, and each control starts inside its range', () => {
  assert.deepEqual(FAMILIES.map(each => each.id), ['storybook', 'soft', 'soaked', 'lines', 'points'])
  for (const family of FAMILIES) {
    assert.equal(familyOf(family.id), family)
    assert.match(family.says, /^[A-Z].*\.$/)
    for (const range of Object.values(family.controls)) assert.ok(range.value >= range.min && range.value <= range.max && range.step > 0)
  }
  assert.equal(familyOf('gold'), undefined)
})

test('a look is made whole from what is given, or refused with a sentence for each thing wrong', () => {
  assert.deepEqual(familyLook(), { ok: true, look: { family: 'storybook', values: { grain: 0.6, edge: 0.5 } } })
  assert.deepEqual(familyLook({ family: 'storybook', values: { grain: 0 } }).look.values, { grain: 0, edge: 0.5 })
  assert.deepEqual(familyLook({ family: 'lines' }).look, { family: 'lines', values: {} })
  assert.deepEqual(familyLook({ family: 'gold' }).problems, ['There is no family "gold": the families are storybook, soft, soaked, lines, points.'])
  assert.equal(familyLook({ values: { grain: 2, edge: '1', shine: 1 } }).problems.length, 3)
  assert.equal(familyLook({ values: { grain: NaN } }).ok, false)
})

test('the painted light is a direction, from above', () => {
  assert.ok(Math.abs(Math.hypot(PAINT_LIGHT.x, PAINT_LIGHT.y, PAINT_LIGHT.z) - 1) < 1e-9)
  assert.ok(PAINT_LIGHT.z > 0)
})

for (const { id } of FAMILIES) test(`${id} paints every mesh over, and taken off leaves the element as it was`, () => {
  const object = element()
  const meshes = meshesOf(object)
  const own = meshes.map(mesh => mesh.material)
  const freed = new Set()
  for (const material of own.flat()) material.addEventListener('dispose', () => freed.add(material))

  const dressed = dress(scene, object, lookOf(id), colourOf)
  for (const [i, mesh] of meshes.entries()) {
    assert.notEqual(mesh.material, own[i], 'each mesh is painted')
    if (Array.isArray(own[i])) assert.equal(mesh.material.length, own[i].length, 'a mesh of many materials keeps as many')
    else if (id !== 'points') assert.deepEqual([mesh.material.side, mesh.material.flatShading], [own[i].side, own[i].flatShading ?? false])
  }
  const extra = meshesOf(object).filter(mesh => !meshes.includes(mesh)).map(mesh => mesh.name)
  assert.deepEqual(extra, { lines: ['family lines'], points: ['family dust'] }[id] ?? [])
  const paint = meshes.flatMap(mesh => mesh.material)
  const gone = new Set()
  for (const material of paint) material.addEventListener('dispose', () => gone.add(material))

  dressed.set(lookOf(id).values)
  dressed.undress()
  assert.deepEqual(meshes.map(mesh => mesh.material), own, 'its own materials are back')
  assert.deepEqual(meshesOf(object), meshes, 'nothing added stays')
  assert.equal(gone.size, new Set(paint).size, 'the paint is freed')
  assert.equal(freed.size, 0, 'the element’s own materials are not')
})

test('lines are drawn along the edges a hand would draw: a box has twelve, a smooth ball none', () => {
  const lines = geometry => {
    const object = new three.Group()
    object.add(new three.Mesh(geometry, new three.MeshStandardNodeMaterial()))
    dress(scene, object, lookOf('lines'), colourOf)
    return meshesOf(object).find(mesh => mesh.name === 'family lines')?.count ?? 0
  }
  assert.equal(lines(new three.BoxGeometry(1, 1, 1)), 12)
  assert.equal(lines(new three.SphereGeometry(0.5, 12, 8)), 0)
})

test('what a mesh gives off and how far it is seen through are kept, so an element’s own controls for them still work', () => {
  const object = new three.Group()
  const lamp = new three.Mesh(new three.BoxGeometry(), new three.MeshStandardNodeMaterial({ emissive: 'white', emissiveIntensity: 0.5 }))
  const glass = new three.Mesh(new three.BoxGeometry(), new three.MeshStandardNodeMaterial({ transparent: true, opacity: 0.4, depthWrite: false }))
  object.add(lamp, glass)
  for (const id of ['storybook', 'soft', 'soaked']) {
    const dressed = dress(scene, object, lookOf(id), colourOf)
    assert.ok(lamp.material.emissiveNode, `${id} keeps the light`)
    assert.ok(!glass.material.emissiveNode)
    assert.deepEqual([glass.material.transparent, glass.material.depthWrite], [true, false])
    dressed.undress()
  }
})

test('an element with nothing in it is dressed without failing', () => {
  for (const { id } of FAMILIES) dress(scene, new three.Group(), lookOf(id), colourOf).undress()
})
