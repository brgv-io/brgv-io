/* A world's plan, live in the frame (W-042): the floor, every tile of it, and each element where the plan stands it.
   An element that is made is drawn as it is: the kit's own, or one Bhargav approved a build of (W-047), from that
   build at its controls' starting values, standing in the middle of its footprint. One not made yet is a plain block
   of its size: see-through, with a dashed outline, so it is never taken for the element itself. It is looked at as an element is, but from above only,
   since it stands on a floor. */
import { useEffect, useMemo, useState } from 'react'
import { makeMany, type Drawn, type Scene3D } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import type { PlanDraft } from '@brgv/api/plans'
import { KIT_TILE } from '@brgv/motifs'
import { kitElement } from '../kit/index.ts'
import { drawMade, madeBuildOf, useMade, type MadeBuild } from '../kit/made.ts'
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

/** A made element's approved build, drawn once where each time it stands. */
function approvedAt(scene: Scene3D, build: MadeBuild, standing: Standing): Drawn {
  const each = standing.at.map(at => {
    const drawn = drawMade(build)(scene)
    drawn.object.position.set(at.x, at.y, at.z)
    return drawn
  })
  const object = new scene.three.Group()
  object.name = standing.id
  for (const drawn of each) object.add(drawn.object)
  return {
    object,
    dispose() {
      object.removeFromParent()
      for (const drawn of each) drawn.dispose()
    },
  }
}

/** Draws the whole plan: the floor, then what stands on it. `made` holds the approved builds of the made elements it
 * names; one not loaded is drawn as a plain block. */
export function drawPlan(scene: Scene3D, plan: PlanDraft, made: ReadonlyMap<string, MadeBuild> = new Map()): Drawn {
  const parts: Drawn[] = [makeMany(scene, KIT_TILE, tilesOf(plan.floor), colourOf)]
  for (const standing of standingOf(plan, made)) {
    const kit = standing.have ? kitElement(standing.id) : undefined
    const approved = made.get(standing.id)
    parts.push(kit ? makeMany(scene, kit, standing.at, colourOf) : approved ? approvedAt(scene, approved, standing) : blocks(scene, standing))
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

/** The approved builds of the made elements a plan names, loaded: empty until they are. */
function useMadeBuilds(plan: PlanDraft): ReadonlyMap<string, MadeBuild> {
  const { made } = useMade()
  const named = plan.elements.flatMap(each => made.get(each.id) ?? [])
  const key = named.map(each => `${each.id}@${each.build}`).join(' ')
  const [builds, setBuilds] = useState<ReadonlyMap<string, MadeBuild>>(new Map())
  useEffect(() => {
    let gone = false
    void Promise.all(named.map(madeBuildOf)).then(got => {
      if (!gone) setBuilds(new Map(got.flatMap(build => (build ? [[build.made.id, build] as const] : []))))
    })
    return () => void (gone = true)
  }, [key])
  return builds
}

export function PlanView({ plan, name }: { plan: PlanDraft; name: string }) {
  const made = useMadeBuilds(plan)
  const draw = useMemo(() => (scene: Scene3D) => drawPlan(scene, plan, made), [plan, made])
  return <ElementView label={`The plan of ${name}: ${saidOf(plan, made)}`} draw={draw} floor />
}
