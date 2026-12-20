/* A world's plan, live in the frame (W-042): the floor, every tile of it, and each element where the plan stands it.
   An element the kit has is drawn as it is. One not built yet is a plain block of its size: see-through, with a
   dashed outline, so it is never taken for the element itself. It is looked at as an element is, but from above only,
   since it stands on a floor. */
import { useMemo } from 'react'
import { makeMany, type Drawn, type Scene3D } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import type { PlanDraft } from '@brgv/api/plans'
import { KIT_TILE } from '@brgv/motifs'
import { kitElement } from '../kit/index.ts'
import { saidOf, standingOf, tilesOf, type Standing } from '../plans/plan.ts'
import { ElementView } from './ElementView.tsx'

/** How far a plain block stands in from its footprint's edge, in metres, so blocks side by side read as separate. */
const INSET = 0.03
/** How much of what is behind a plain block shows through it, and its outline's dashes, in metres. */
const SEEN_THROUGH = 0.72
const DASH = { dashSize: 0.1, gapSize: 0.07 } as const

/** The twelve edges of a box, as the ends of each, one after another. */
function edges(min: readonly [number, number, number], max: readonly [number, number, number]): number[] {
  const corner = (i: number) => [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]]
  const pairs = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  return pairs.flatMap(([a, b]) => [...corner(a!), ...corner(b!)])
}

/** The plain blocks of one element not built yet: one box for each time it stands, and their outlines, dashed. */
function blocks(scene: Scene3D, standing: Standing): Drawn {
  const THREE = scene.three
  const [x, y, z] = [standing.size.x - INSET * 2, standing.size.y - INSET * 2, standing.size.z]
  const box = new THREE.BoxGeometry(x, y, z)
  const fill = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(colourOf('tile-white')), roughness: 1, metalness: 0, transparent: true, opacity: 1 - SEEN_THROUGH, depthWrite: false })
  const mesh = new THREE.InstancedMesh(box, fill, standing.at.length)
  mesh.name = `${standing.id}, plain blocks`
  const matrix = new THREE.Matrix4()
  standing.at.forEach((at, i) => mesh.setMatrixAt(i, matrix.makeTranslation(at.x, at.y, at.z + z / 2)))
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()

  const outline = new THREE.BufferGeometry()
  outline.setAttribute('position', new THREE.Float32BufferAttribute(standing.at.flatMap(at => edges([at.x - x / 2, at.y - y / 2, at.z], [at.x + x / 2, at.y + y / 2, at.z + z])), 3))
  const dashed = new THREE.LineDashedNodeMaterial({ color: new THREE.Color(colourOf('tile-white')), ...DASH })
  const lines = new THREE.LineSegments(outline, dashed)
  lines.name = `${standing.id}, outlines`
  lines.computeLineDistances()

  const object = new THREE.Group()
  object.name = standing.id
  object.add(mesh, lines)
  return {
    object,
    dispose() {
      object.removeFromParent()
      mesh.dispose()
      for (const each of [box, fill, outline, dashed]) each.dispose()
    },
  }
}

/** Draws the whole plan: the floor, then what stands on it. */
export function drawPlan(scene: Scene3D, plan: PlanDraft): Drawn {
  const parts: Drawn[] = [makeMany(scene, KIT_TILE, tilesOf(plan.floor), colourOf)]
  for (const standing of standingOf(plan)) {
    const made = standing.have ? kitElement(standing.id) : undefined
    parts.push(made ? makeMany(scene, made, standing.at, colourOf) : blocks(scene, standing))
  }
  const object = new scene.three.Group()
  object.name = 'plan'
  for (const part of parts) object.add(part.object)
  return {
    object,
    dispose() {
      object.removeFromParent()
      for (const part of parts) part.dispose()
    },
  }
}

export function PlanView({ plan, name }: { plan: PlanDraft; name: string }) {
  const draw = useMemo(() => (scene: Scene3D) => drawPlan(scene, plan), [plan])
  return <ElementView label={`The plan of ${name}: ${saidOf(plan)}`} draw={draw} floor />
}
