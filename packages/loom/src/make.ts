import type { BufferGeometry, Material, Object3D } from 'three/webgpu'
import type { Element3D } from './element.ts'
import { lookOf, type Finish } from './look.ts'
import { insideBorder, outline } from './outline.ts'
import type { ColourOf, Scene3D, Xyz } from './space.ts'

interface Part {
  readonly name: string
  readonly geometry: BufferGeometry
  readonly material: Material
}

export interface Drawn {
  /** Add it to the scene; its position is the caller's to set. */
  readonly object: Object3D
  /** Removes it from the scene and frees its GPU memory. */
  dispose(): void
}

/** One mesh part for a plain element; with a border, two: the inner face and the border band round it, each with
 * the finish the swatch's look gives it. */
function parts(scene: Scene3D, element: Element3D, colourOf: ColourOf): Part[] {
  const THREE = scene.three
  const toShape = (e: Element3D) => new THREE.Shape(outline(e).map(p => new THREE.Vector2(p.x, p.y)))
  const extrude = (shape: InstanceType<typeof THREE.Shape>) => new THREE.ExtrudeGeometry(shape, { depth: element.size.z, bevelEnabled: false })
  const look = lookOf(colourOf(element.swatch))
  const made = (f: Finish) => new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(f.colour), roughness: f.roughness, metalness: f.metalness })
  const glowing = (material: InstanceType<typeof THREE.MeshStandardNodeMaterial>, colour: string, glow: number) => {
    material.emissive.set(colour)
    material.emissiveIntensity = Math.min(1, Math.max(0, glow))
    return material
  }

  const inner = insideBorder(element)
  if (!element.border || !inner) return [{ name: element.id, geometry: extrude(toShape(element)), material: made(look.face) }]
  const band = toShape(element)
  band.holes.push(new THREE.Path(outline(inner).map(p => new THREE.Vector2(p.x, p.y))))
  return [
    { name: element.id, geometry: extrude(toShape(inner)), material: made(look.face) },
    { name: `${element.id} border`, geometry: extrude(band), material: glowing(made(look.edge), look.glow, element.border.glow ?? 0) },
  ]
}

function disposeParts(made: readonly Part[]) {
  for (const part of made) {
    part.geometry.dispose()
    part.material.dispose()
  }
}

export function makeElement(scene: Scene3D, element: Element3D, colourOf: ColourOf): Drawn {
  const THREE = scene.three
  const made = parts(scene, element, colourOf)
  const object = new THREE.Group()
  object.name = element.id
  for (const part of made) {
    const mesh = new THREE.Mesh(part.geometry, part.material)
    mesh.name = part.name
    object.add(mesh)
  }
  return {
    object,
    dispose() {
      object.removeFromParent()
      disposeParts(made)
    },
  }
}

/** The same element at many positions: one instanced mesh per part, so thousands cost about one draw call each. */
export function makeMany(scene: Scene3D, element: Element3D, positions: readonly Xyz[], colourOf: ColourOf): Drawn {
  const THREE = scene.three
  const made = parts(scene, element, colourOf)
  const object = new THREE.Group()
  object.name = element.id
  const matrix = new THREE.Matrix4()
  const meshes = made.map(part => {
    const mesh = new THREE.InstancedMesh(part.geometry, part.material, positions.length)
    mesh.name = part.name
    positions.forEach((p, i) => mesh.setMatrixAt(i, matrix.makeTranslation(p.x, p.y, p.z)))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    object.add(mesh)
    return mesh
  })
  return {
    object,
    dispose() {
      object.removeFromParent()
      for (const mesh of meshes) mesh.dispose()
      disposeParts(made)
    },
  }
}
