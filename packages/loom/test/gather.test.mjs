// One element standing in many places: drawn once, copied, its like meshes drawn together. Whether it looks the same is
// judged on the GPU; here, that every mesh is still where it was, and what is made is freed.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as three from 'three/webgpu'
import * as TSL from 'three/tsl'
import { TOGETHER, drawAt, gather } from '../src/index.ts'

const scene = { three: { ...three, TSL }, scene: new three.Scene() }
const meshesOf = object => {
  const found = []
  object.traverse(each => each.isMesh && found.push(each))
  return found
}
/** Where everything under an object is, in the world, an instance as a mesh of its own: sorted, so order is no matter. */
const placesOf = object => {
  object.updateMatrixWorld(true)
  const at = new three.Matrix4()
  return meshesOf(object).flatMap(mesh => (mesh.isInstancedMesh
    ? Array.from({ length: mesh.count }, (_, i) => (mesh.getMatrixAt(i, at), at.clone().premultiply(mesh.matrixWorld)))
    : [mesh.matrixWorld])).map(m => m.elements.map(n => (Math.round(n * 1e4) / 1e4 || 0)).join(' ')).sort()
}

/** A tile of tufts, as grass is made: many meshes of one shape in two finishes, some placed by their matrix alone. */
function tufts(count = 30) {
  const object = new three.Group()
  object.name = 'tufts'
  const geometry = new three.BoxGeometry(0.1, 0.1, 0.2)
  const finishes = [new three.MeshStandardNodeMaterial(), new three.MeshStandardNodeMaterial()]
  for (let i = 0; i < count; i++) {
    const mesh = new three.Mesh(geometry, finishes[i % 2])
    if (i % 3) mesh.position.set(i / 30, 0.2, 0.1)
    else {
      mesh.matrixAutoUpdate = false
      mesh.matrix.makeScale(1, 2, 1).setPosition(i / 30, 0, 0)
    }
    object.add(mesh)
  }
  const freed = []
  return { object, geometry, finishes, freed, dispose: () => { freed.push('own'); geometry.dispose(); finishes.forEach(f => f.dispose()) } }
}

test('meshes that share their shape and finish are drawn together, each where it was, and in the object the code made', () => {
  const drawn = tufts()
  drawn.object.position.set(3, 4, 5)
  const was = placesOf(drawn.object)
  const light = gather(scene, drawn)
  assert.equal(light.object, drawn.object)
  assert.equal(meshesOf(light.object).length, 2, 'one for each finish')
  assert.deepEqual(placesOf(light.object), was)
  let gone = 0
  for (const mesh of meshesOf(light.object)) mesh.addEventListener('dispose', () => gone++)
  light.dispose()
  assert.deepEqual([gone, drawn.freed], [2, ['own']])
})

test('what would look different drawn together is left as it is', () => {
  const same = (change, count = TOGETHER) => {
    const object = new three.Group()
    const geometry = new three.BoxGeometry()
    const material = new three.MeshStandardNodeMaterial()
    for (let i = 0; i < count; i++) {
      const mesh = new three.Mesh(geometry, material)
      change?.(mesh, material)
      object.add(mesh)
    }
    return meshesOf(gather(scene, { object, dispose() {} }).object).length
  }
  assert.equal(same(), 1)
  assert.equal(same(null, TOGETHER - 1), TOGETHER - 1, 'a few are not worth it')
  for (const [why, change] of Object.entries({
    'seen through, drawn far to near': (_, material) => Object.assign(material, { transparent: true, depthWrite: false }),
    'hidden': mesh => (mesh.visible = false),
    'mirrored': mesh => mesh.scale.set(-1, 1, 1),
    'with something of its own to do as it is drawn': mesh => (mesh.onBeforeRender = () => {}),
    'of several finishes': (mesh, material) => (mesh.material = [material]),
  })) assert.equal(same(change), TOGETHER, why)
})

test('a thing is drawn once however many places it stands in, and stands in each as if drawn there', () => {
  const places = [{ x: 0, y: 0, z: 0 }, { x: 5, y: -2, z: 0.2 }, { x: -7, y: 1, z: 0.2 }]
  const anew = new three.Group()
  for (const place of places) {
    const { object } = tufts()
    object.position.set(place.x, place.y, place.z)
    anew.add(object)
  }
  let draws = 0
  let one
  const many = drawAt(scene, () => (draws++, (one = tufts())), places)
  assert.equal(draws, 1)
  assert.equal(many.object.name, 'tufts')
  assert.equal(meshesOf(many.object).length, 2 * places.length)
  assert.deepEqual(placesOf(many.object), placesOf(anew))
  assert.equal(new Set(meshesOf(many.object).map(mesh => mesh.geometry)).size, 1, 'every copy has the same shape')
  let gone = 0
  for (const mesh of meshesOf(many.object)) mesh.addEventListener('dispose', () => gone++)
  scene.scene.add(many.object)
  many.dispose()
  assert.deepEqual([gone, one.freed, many.object.parent], [6, ['own'], null])
})

test('a value the code works out from where its object stands is worked out for each copy', () => {
  let toTile
  let seen = 0
  const many = drawAt(scene, given => {
    assert.ok(given.three.TSL.vec4 && given.three.Group, "the code has all of the stage's three.js")
    const { object, dispose } = tufts()
    toTile = given.three.TSL.uniform(new three.Matrix4()).onRenderUpdate(() => void toTile.value.copy(object.matrixWorld).invert())
    object.children[0].onBeforeRender = () => seen++
    return { object, dispose }
  }, [{ x: 1, y: 2, z: 0 }, { x: -4, y: 0, z: 3 }])
  assert.equal(toTile.updateType, three.NodeUpdateType.OBJECT, 'three.js asks again for each mesh, not once a picture')
  many.object.position.set(10, 0, 0)
  many.object.updateMatrixWorld(true)
  for (const [i, x, y, z] of [[0, -11, -2, 0], [1, -6, 0, -3], [0, -11, -2, 0]]) for (const mesh of meshesOf(many.object.children[i])) {
    mesh.onBeforeRender()
    toTile.update({})
    assert.deepEqual(new three.Vector3().setFromMatrixPosition(toTile.value).toArray().map(n => n || 0), [x, y, z])
  }
  assert.equal(seen, 3, 'and what the code does as a mesh is drawn is still done')
})
