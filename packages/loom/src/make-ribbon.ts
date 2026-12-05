import type { BufferGeometry, Material } from 'three/webgpu'
import { lookOf, type Finish } from './look.ts'
import type { Drawn } from './make.ts'
import { segmentLength, unknownSkin, type Skin } from './skin.ts'
import type { ColourOf, Scene3D } from './space.ts'
import type { MeshData, RibbonData } from './surface.ts'

/** Draws a ribbon with its skin: the top and underside carry the skin, the sides are the skin's edge finish, as a
 * tile's border runs down its sides. */
export function makeRibbon(scene: Scene3D, ribbon: RibbonData, skin: Skin, colourOf: ColourOf): Drawn {
  const THREE = scene.three
  const geometryOf = (mesh: MeshData) => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3))
    geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3))
    geometry.setAttribute('uv', new THREE.BufferAttribute(mesh.uvs, 2))
    geometry.setAttribute('stretch', new THREE.BufferAttribute(mesh.stretch, 1))
    geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1))
    geometry.computeBoundingSphere()
    return geometry
  }
  const made = (f: Finish) => new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(f.colour), roughness: f.roughness, metalness: f.metalness })
  const parts: [string, BufferGeometry, Material][] = [
    ['faces', geometryOf(ribbon.faces), skinMaterial(scene, ribbon, skin, colourOf)],
    ['sides', geometryOf(ribbon.sides), made(lookOf(colourOf(skin.swatch)).edge)],
  ]
  const object = new THREE.Group()
  object.name = 'ribbon'
  for (const [name, geometry, material] of parts) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = `ribbon ${name}`
    object.add(mesh)
  }
  return {
    object,
    dispose() {
      object.removeFromParent()
      for (const [, geometry, material] of parts) {
        geometry.dispose()
        material.dispose()
      }
    },
  }
}

/** A material that draws the skin from each point's address (its uv, in metres). For segments: the distance
 * to the cell's rounded rectangle is worked out per pixel, and the line's edges are smoothed over the width of a
 * pixel (the distance's screen derivative), so the lines stay sharp near and far with no texture. */
function skinMaterial(scene: Scene3D, ribbon: RibbonData, skin: Skin, colourOf: ColourOf): Material {
  const THREE = scene.three
  const { abs, attribute, clamp, color, float, fwidth, length, max, min, mix, step, uv, vec2 } = THREE.TSL
  switch (skin.kind) {
    case 'segments': {
      const long = segmentLength(ribbon, skin)
      const wide = ribbon.width / skin.lanes
      const half = ribbon.width / 2
      const stretch = attribute<'float'>('stretch', 'float')
      const address = uv()
      // From the cell's centre, in metres on the surface.
      const along = address.x.sub(address.x.div(long).floor().add(0.5).mul(long)).mul(stretch)
      const across = address.y.add(half).sub(address.y.add(half).div(wide).floor().add(0.5).mul(wide))
      const cellLong = stretch.mul(long)
      const r = min(float(skin.cornerRadius), min(cellLong.mul(0.5), float(wide / 2)))
      const qx = abs(along).sub(cellLong.mul(0.5).sub(r))
      const qy = abs(across).sub(float(wide / 2).sub(r))
      const distance = length(vec2(max(qx, 0), max(qy, 0))).add(min(max(qx, qy), 0)).sub(r)
      // Half a pixel, in metres on the surface. A pixel is coloured by how much of it the line covers, so a line
      // thinner than a pixel far away fades evenly instead of breaking into dashes.
      const pixel = max(fwidth(distance), 1e-5).mul(0.5)
      // Beyond a straight side the next cell's line carries on; beyond a corner's arc is the face.
      const corner = step(0, min(qx, qy))
      const outer = float(skin.line).mul(float(1).sub(corner))
      const covered = min(distance.add(pixel), outer).sub(max(distance.sub(pixel), -skin.line))
      const look = lookOf(colourOf(skin.swatch))
      const weight = clamp(covered.div(pixel.mul(2)), 0, 1)
      const material = new THREE.MeshStandardNodeMaterial() as Material & { colorNode: unknown; roughnessNode: unknown; metalnessNode: unknown }
      material.colorNode = mix(color(new THREE.Color(look.face.colour)), color(new THREE.Color(look.edge.colour)), weight)
      material.roughnessNode = mix(float(look.face.roughness), float(look.edge.roughness), weight)
      material.metalnessNode = mix(float(look.face.metalness), float(look.edge.metalness), weight)
      return material
    }
    default:
      return unknownSkin(skin.kind)
  }
}
