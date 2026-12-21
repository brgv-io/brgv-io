/* One element standing in many places, light enough for a whole world's plan, looking as if it were drawn anew in each.
   An element may be slow to draw and made of hundreds of small meshes: a tile of grass is one for each tuft. Alone that
   is quick; a lawn of them is seconds of work and a hundred thousand draw calls. So it is drawn once and copied, every
   copy with the same shapes and finishes (`drawAt`), and its meshes that share both are drawn together (`gather`).

   Only for a thing shown as it was drawn. A family (`dress`) lights each mesh as a form of its own, so what is dressed
   is never gathered. */
import type { InstancedMesh, Material, Matrix4, Mesh, Object3D, UniformNode } from 'three/webgpu'
import type { Drawn } from './make.ts'
import type { Scene3D, Xyz } from './space.ts'

/** How many meshes must share a shape and a finish before they are drawn together. */
export const TOGETHER = 8

/** Whether a mesh looks the same drawn with others: one finish, nothing under it, seen, and nothing of its own that an
 * instance cannot have. What is seen through and leaves no depth is drawn far to near, mesh by mesh, so it stays. */
function plain(mesh: Mesh): boolean {
  const kind = mesh as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isBatchedMesh?: boolean }
  const material = mesh.material as Material | Material[]
  if (!mesh.isMesh || kind.isInstancedMesh || kind.isSkinnedMesh || kind.isBatchedMesh) return false
  if (Array.isArray(material) || (material.transparent && !material.depthWrite)) return false
  if (Object.hasOwn(mesh, 'onBeforeRender') || Object.hasOwn(mesh, 'onAfterRender')) return false
  return mesh.children.length === 0 && !mesh.morphTargetInfluences?.length && mesh.matrixWorld.determinant() > 0
}

/** Whether a mesh and all it hangs from, up to `top`, are shown. */
function seen(mesh: Object3D, top: Object3D): boolean {
  for (let each: Object3D | null = mesh; each; each = each === top ? null : each.parent) if (!each.visible) return false
  return true
}

/** The same drawn thing, its many like meshes drawn as one. It is changed in place: its object is still the one its own
 * code made and knows, so it can be placed as before. */
export function gather(scene: Scene3D, drawn: Drawn): Drawn {
  const { object } = drawn
  object.updateWorldMatrix(false, true)
  const alike = new Map<string, Mesh[]>()
  object.traverse(each => {
    const mesh = each as Mesh
    if (mesh === object || !mesh.isMesh || !plain(mesh) || !seen(mesh, object)) return
    const key = [mesh.geometry.uuid, (mesh.material as Material).uuid, mesh.renderOrder, mesh.layers.mask, mesh.castShadow, mesh.receiveShadow].join(' ')
    const those = alike.get(key)
    if (those) those.push(mesh)
    else alike.set(key, [mesh])
  })

  const back: Matrix4 = object.matrixWorld.clone().invert()
  const at = new scene.three.Matrix4()
  const gathered = [...alike.values()].filter(meshes => meshes.length >= TOGETHER).map(meshes => {
    const [first] = meshes as [Mesh, ...Mesh[]]
    const many = new scene.three.InstancedMesh(first.geometry, first.material, meshes.length)
    many.name = `${first.name || 'mesh'}, gathered`
    many.renderOrder = first.renderOrder
    many.layers.mask = first.layers.mask
    many.castShadow = first.castShadow
    many.receiveShadow = first.receiveShadow
    meshes.forEach((mesh, i) => {
      many.setMatrixAt(i, at.multiplyMatrices(back, mesh.matrixWorld))
      mesh.removeFromParent()
    })
    many.instanceMatrix.needsUpdate = true
    many.computeBoundingSphere()
    object.add(many)
    return many
  })
  return {
    object,
    dispose() {
      for (const many of gathered) {
        many.removeFromParent()
        many.dispose()
      }
      drawn.dispose()
    },
  }
}

/** The stage as an element's code sees it, noting every value the code gives its finishes, such as where it stands. */
function noting(scene: Scene3D): { readonly scene: Scene3D; readonly noted: UniformNode<string, unknown>[] } {
  const { TSL } = scene.three
  const noted: UniformNode<string, unknown>[] = []
  const uniform = ((...given: Parameters<typeof TSL.uniform>) => {
    const made = TSL.uniform(...given)
    noted.push(made as unknown as UniformNode<string, unknown>)
    return made
  }) as typeof TSL.uniform
  return { scene: { ...scene, scene: scene.scene, three: { ...scene.three, TSL: { ...TSL, uniform } } }, noted }
}

/** Draws a thing once and stands it in each place: `draw` runs once, however many there are.
 *
 * Its code may work out a value from where its object stands, as grass does to end at its own tile's edge. three.js
 * works such a value out once a picture, which is right for one object; here it is worked out again for each copy, with
 * the object the code knows moved to where that copy stands. */
export function drawAt(scene: Scene3D, draw: (scene: Scene3D) => Drawn, places: readonly Xyz[]): Drawn {
  const { NodeUpdateType, Group } = scene.three
  const { scene: given, noted } = noting(scene)
  const one = gather(scene, draw(given))
  const known = one.object
  let placed = false
  for (const value of noted) {
    if (value.updateType !== NodeUpdateType.RENDER && value.updateType !== NodeUpdateType.FRAME) continue
    value.updateType = NodeUpdateType.OBJECT
    placed = true
  }

  const object = new Group()
  object.name = known.name
  const parts: Object3D[] = []
  known.traverse(each => void parts.push(each))
  const own: InstancedMesh[] = []
  for (const place of places) {
    const copy = known.clone(true)
    copy.position.set(place.x, place.y, place.z)
    const stand = () => {
      if (known.matrixWorld.equals(copy.matrixWorld)) return
      copy.matrixWorld.decompose(known.position, known.quaternion, known.scale)
      known.updateMatrixWorld(true)
    }
    // A copy is made in the same order as what it copies, and without what the code does around drawing each part.
    let i = 0
    copy.traverse(each => {
      const part = parts[i++]!
      const mesh = each as InstancedMesh
      if (mesh.isInstancedMesh) own.push(mesh)
      const before = Object.hasOwn(part, 'onBeforeRender') ? part.onBeforeRender : null
      if (Object.hasOwn(part, 'onAfterRender')) each.onAfterRender = part.onAfterRender
      if (placed || before) each.onBeforeRender = (...given) => {
        if (placed) stand()
        before?.apply(each, given)
      }
    })
    object.add(copy)
  }
  return {
    object,
    dispose() {
      object.removeFromParent()
      for (const each of own) each.dispose()
      one.dispose()
    },
  }
}
