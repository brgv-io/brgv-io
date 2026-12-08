/**
 * THE AGENT IN 3D (step 1 of the 3D plan, 2026-12-08): the same character the SVG draws, made from the same look and
 * moved by the same frames, as a three.js object for the 3D world. Nothing is traced from the SVG: the head is a real
 * sphere, and everything that makes it the agent is read from where the SVG reads it.
 *
 * - **Its shading is the SVG's**, not a lit material's: one flat colour, and its dark side where the SVG puts it. The
 *   SVG paints the head in its shade, then its lit side over it — the head again, moved toward the light (up and to
 *   the left) by `LIFT` of its radius. Seen straight on, a point of a sphere is where its normal points, so a point is
 *   lit when its normal, as the camera sees it, is inside that moved circle. Measured in view space, the dark band
 *   stays on the side away from the light from wherever it is seen, as a drawing's would. Its depth's bands
 *   (`bandsOf`) are the same circles moved further or less, painted over in the same order. No lights, no gradient.
 * - **Its face is the SVG's face**, drawn from the same frame (`SphereFrame.eyes`, `brows`) into a canvas, and laid
 *   on the front of the head straight on, as the SVG lays it flat: so blinks, glances, lids and brows are its own.
 *   The canvas is drawn again only when the face changes.
 * - **It is turned as its look says** (`rotate-x`, `-y`, `-z`, in the SVG's order: Y, then X, then Z), so its face
 *   turns with it.
 * - **It is soft, and rests under its own weight.** The SVG says how heavy it is at every moment: how far its head's
 *   centre has sunk toward the floor as it settles, breathes, lands and jiggles (`halfHeight` in `sphere-motion`,
 *   each material sinking its own way). Here that sink presses it onto the tile: what would pass the tile's top is
 *   laid on it, so its base is a flat patch that grows with its weight; it swells to keep its volume, more low down
 *   than high up, as a soft thing sags; and its rim, where it meets the tile, is rounded as softly as its material is
 *   smoothed in the SVG (`SOFT`: a ball crisp, jelly soft, slime pooled). Lifted clear of the floor it is round
 *   again. The face is fixed to its surface, so it rides the body as it spreads.
 * - **It moves as the frames say**: its head where the frame's head is, so a hop, a bounce or a jump carries over.
 *
 * The sphere is made here; every other shape in a file of its own under `three-shapes/` (step 2), and drawn as the
 * sphere until it is made. three.js is handed in (the stage's copy), so the package does
 * not depend on it. The object stands on a z-up ground with its front toward −y, as loom's world is laid out.
 */
import { agentColours, eyeColours } from "./agent-colours.ts"
import type { AgentActionCut } from "./agent-actions.ts"
import type { SphereFrame, SphereMotion } from "./sphere-motion.ts"
import { patchesOf, type AgentShape } from "./agent-shape.ts"
import { drawSurface, MOST_PATCHES, surfaceOf } from "./three-texture.ts"
import { SHAPES_3D, tail as makeTail, type Moment3D, type Part3D, type Solid3D } from "./three-shapes/index.ts"

type Three = typeof import("three/webgpu")
type Object3D = import("three/webgpu").Object3D

/** How far the lit side is moved toward the light, of the head's radius: the SVG's (`sphere-motion`, `lift`). */
export const LIFT = 0.32
/** Toward the light, as the camera sees it, y up: the SVG's light, up and to the left. */
const LIGHT = (() => {
  const [x, y] = [-0.45, 0.6]
  const l = Math.hypot(x, y)
  return { x: x / l, y: y / l }
})()
/**
 * How a flat-sided solid's tone is moved by the way it faces — up, left, right and down, as the camera sees it — before it
 * is measured from its front's, and in how many steps a unit it is drawn: the SVG's (`agent-shape.ts`, `facing`).
 */
const FACING = { up: 0.35, left: 0.15, right: -1, down: -0.7 } as const
const TONE_STEPS = 24
/** The face canvas, px across: the head's width. */
const FACE_PX = 512
/** How many rings and how many points round a ring the body is made of. */
const RINGS = 96
const ROUND = 128
/** How round its rim is where it meets the floor, of its radius, a material at a time, after how many times the SVG
 * smooths its settled outline (`SOFT`: 0, 3 and 7). Provisional. */
const RIM = { ball: 0.03, jelly: 0.11, slime: 0.2 } as const
/** How much more it swells low down than high up as it sags, a material at a time, of how far it has sunk. */
const SAG = { ball: 0.15, jelly: 0.45, slime: 0.8 } as const
/** How deep it sinks, in heads, before its rim on the floor is as soft as its material makes it. */
const RIM_IN = 0.2
/**
 * How it gives as it moves, by its material. It is stretched along the way it is going, the faster the more
 * (`stretch`, per head a second, up to `most`), at once. And it wobbles: a landing stops it while it is still falling,
 * which squashes it (`kick`, per head a second it was falling) and sets it swinging back and forth through round,
 * `hz` times a second, losing `damping` of each swing. A ball hardly gives; slime gives most and wobbles longest.
 */
const GIVE = {
  ball: { stretch: 0.004, most: 0.08, kick: 0.04, hz: 8, damping: 0.6 },
  jelly: { stretch: 0.012, most: 0.3, kick: 0.2, hz: 4.5, damping: 0.22 },
  slime: { stretch: 0.02, most: 0.45, kick: 0.34, hz: 3, damping: 0.14 },
} as const

export interface Agent3D {
  /** Its root: add it to the scene, and place it where it stands. */
  readonly object: Object3D
  /** Draws one moment of it, as the SVG would: the frame, the look it is painted in then, and the nest it is in. */
  paint(frame: SphereFrame, m: SphereMotion, nest: { x: number; y: number; r: number }, shift?: { x: number; y: number }, hidden?: boolean, cut?: AgentActionCut | null): void
  dispose(): void
}

/** Whether `shape` has been made in 3D: the sphere always; any other once its file under `three-shapes/` makes it. */
export const madeIn3D = (shape: string): boolean => shape === "sphere" || !!SHAPES_3D[shape as keyof typeof SHAPES_3D]

/** Makes an agent `size` metres in radius, its colours and face drawn at its first `paint`. */
export function makeAgent3D(THREE: Three, size = 1): Agent3D {
  const T = THREE.TSL
  const root = new THREE.Group()
  // Its own frame is the SVG's turned into 3D: y up, z toward you. The ground's is z up: stood up, it faces −y.
  root.rotation.x = Math.PI / 2
  const head = new THREE.Group()
  root.add(head)

  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = FACE_PX
  const ctx = canvas.getContext("2d")!
  const face = new THREE.CanvasTexture(canvas)
  face.colorSpace = THREE.SRGBColorSpace
  face.generateMipmaps = false
  face.minFilter = THREE.LinearFilter

  // Its tones, worked out from its paint and shade at a paint: dark side, lit side, and depth's three bands; and a
  // flat-sided solid's, one a step from its dark side (−1) to halfway to white (0.5). The same again for its marks'
  // ink, which is toned as the surface under it is.
  const tonesOf = () => {
    const steps = Array.from({ length: 1.5 * TONE_STEPS + 1 }, () => new THREE.Color())
    return { dark: T.uniform(new THREE.Color()), lit: T.uniform(new THREE.Color()), b0: T.uniform(new THREE.Color()), b2: T.uniform(new THREE.Color()), steps, ramp: T.uniformArray<"color">(steps, "color") }
  }
  const tone = tonesOf()
  const ink = tonesOf()
  const depth = T.uniform(0)
  // The way its front faces, turned as its look is.
  const frontWay = T.uniform(new THREE.Vector3(0, 0, 1))
  const facingOf = (n: typeof T.normalView) =>
    n.y.max(0).mul(FACING.up).add(n.x.negate().max(0).mul(FACING.left)).add(n.x.max(0).mul(FACING.right)).add(n.y.negate().max(0).mul(FACING.down))
  // How far inside the lit circle moved `k` of the way a point is: 1 inside, 0 outside, the edge between them a pixel
  // wide, as the SVG's edge is anti-aliased, so the step is still flat colour, not a falloff.
  const inside = (k: number) => {
    const d = T.length(T.normalView.xy.sub(T.vec2(LIGHT.x * LIFT * k, LIGHT.y * LIFT * k))).sub(1)
    const px = T.fwidth(d).max(1e-4)
    return T.float(1).sub(T.smoothstep(px.negate(), px, d))
  }
  // Its surface's marks, drawn on a canvas a row a patch (`three-texture.ts`), and where each patch's row is.
  const marksCanvas = document.createElement("canvas")
  marksCanvas.width = marksCanvas.height = 1
  // A texture keeps the size it was first sent to the GPU at, so each drawing of the marks gets a texture of its own.
  const marksTexture = () => {
    const t = new THREE.CanvasTexture(marksCanvas)
    t.generateMipmaps = false
    t.minFilter = THREE.LinearFilter
    return t
  }
  let marks = marksTexture()
  const marksNode = T.texture(marks)
  const rows = Array.from({ length: MOST_PATCHES }, () => new THREE.Vector4())
  const rowOf = T.uniformArray<"vec4">(rows, "vec4")
  const marked = T.uniform(0)
  const colour = T.Fn(() => {
    const banded = T.select(depth.greaterThan(0), T.float(1), T.float(0))
    // Where it is flat-sided, toned where it faces as the SVG tones it: no lit circle, but each way its own tone, a step
    // at a time, measured from the way its front faces, so its faces differ and its edges round from one to the next.
    const toned = facingOf(T.normalView).sub(facingOf(T.transformNormalToView(frontWay))).clamp(-1, 0.5)
    const step = T.int(toned.mul(TONE_STEPS).round().add(TONE_STEPS))
    const shaded = (t: typeof tone) => {
      let c = T.mix(t.dark, t.lit, inside(1))
      c = T.mix(c, t.b0, inside(0.5).mul(banded))
      c = T.mix(c, t.lit, inside(1).mul(banded))
      c = T.mix(c, t.b2, inside(1.6).mul(banded))
      return T.mix(c, t.ramp.element(step), T.attribute("facing", "float"))
    }
    let c = shaded(tone)
    // Its marks, where a point is on a patch (and its triangle all on the same one): in their ink, toned the same way.
    const on = T.attribute("surface", "vec4")
    const row = rowOf.element(T.int(on.x.max(0).round()))
    const round = T.fract(T.atan(on.z, on.y).div(2 * Math.PI))
    const u = T.select(row.z.greaterThan(0.5), round, on.y)
    const v = row.x.add(on.w.mul(row.y.sub(row.x)))
    const onPatch = T.select(on.x.greaterThan(-0.5).and(T.fwidth(on.x).lessThan(1e-3)), T.float(1), T.float(0))
    const mark = marksNode.sample(T.vec2(u, T.float(1).sub(v))).a.mul(onPatch).mul(marked)
    c = T.mix(c, shaded(ink), mark)
    // The face, laid on the front straight on: the canvas spans the head, its top up. It is fixed to where a point
    // was on the round head, so it rides the body as it spreads.
    const rest = T.attribute("rest", "vec3")
    const drawn = T.texture(face, rest.xy.mul(0.5).add(0.5))
    const onFront = T.select(rest.z.greaterThan(0), drawn.a, T.float(0))
    return T.mix(c, drawn.rgb, onFront)
  })
  const material = new THREE.MeshBasicNodeMaterial()
  material.colorNode = colour()
  // Going down through its opening, nothing of it under the floor is drawn: it is under the tile.
  const through = T.uniform(0)
  const floorZ = T.uniform(0)
  material.maskNode = T.positionWorld.z.greaterThanEqual(floorZ).or(through.lessThan(0.5))
  // Its body: the sphere until its look says another shape that has been made in 3D.
  let solid = sphereSolid()
  let patches = patchesOf("sphere")
  let geometry = geometryOf(THREE, solid, surfaceOf(solid.base, patches))
  let shapeName = "sphere"
  const mesh = new THREE.Mesh(geometry, material)
  mesh.scale.setScalar(size)
  head.add(mesh)

  // The opening it dives through: dark, flat on the tile, as wide as the SVG's cut circle.
  const holeMaterial = new THREE.MeshBasicNodeMaterial()
  holeMaterial.colorNode = T.mix(tone.dark, T.vec3(0, 0, 0), 0.75)
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1, ROUND), holeMaterial)
  hole.rotation.x = -Math.PI / 2
  hole.position.y = 1e-3 * size
  hole.visible = false
  root.add(hole)

  // Its tail, made once its look first has one on.
  let part: Part3D | null = null
  let partTried = false
  let painted = ""
  // The marks last drawn: the shape and the look they were drawn for.
  let drawn = ""
  let lookKey = ""
  let shaped = ""
  // Its lowest point as last pressed, about its centre, in heads: what its give stretches about, and what tells a landing.
  let lowest = -1
  // Its give: how far it is stretched (1 round, over 1 tall, under 1 squashed), how fast that is changing, and where it
  // was a moment ago, to tell how fast it is going.
  const give = { stretch: 1, wobble: 0, swing: 0, was: null as null | { high: number; at: number; speed: number } }

  /** Moves its give on to now, and stretches it by it, about its lowest point so it stays where it stands. */
  const springs = (m: SphereMotion, high: number, lowest: number) => {
    const made = GIVE[(m.body in GIVE ? m.body : "jelly") as keyof typeof GIVE]
    // Its own give, set on its look: each a share of its material's. No wobble left is a swing that dies at once.
    const g = {
      stretch: made.stretch * m.giveStretch,
      kick: made.kick * m.giveSquash,
      most: Math.min(0.8, made.most * Math.max(1, m.giveStretch, m.giveSquash)),
      hz: made.hz,
      damping: m.giveWobble > 0 ? Math.min(2, made.damping / m.giveWobble) : 2,
    }
    const now = performance.now()
    const was = give.was
    const dt = was ? Math.min(0.05, Math.max(0, (now - was.at) / 1000)) : 0
    const speed = was && dt > 0 ? (high - was.high) / dt : 0
    give.was = { high, at: now, speed }
    if (dt > 0) {
      // Stretched by how fast it goes, catching up within a few frames.
      const to = 1 + Math.min(g.most, g.stretch * Math.abs(speed))
      give.stretch += (to - give.stretch) * Math.min(1, dt / 0.04)
      // Landing: it was falling, and the floor stopped it.
      if (high + lowest < 0.05 && was!.speed < -2 && speed > was!.speed) give.swing -= g.kick * (speed - was!.speed) * Math.min(1, -was!.speed / 4)
      const w = 2 * Math.PI * g.hz
      for (let i = 0, n = 4, h = dt / n; i < n; i++) {
        give.swing += (-w * w * give.wobble - 2 * g.damping * w * give.swing) * h
        give.wobble += give.swing * h
      }
      give.wobble = Math.max(-g.most, Math.min(g.most, give.wobble))
    }
    const tall = Math.max(1 - g.most, give.stretch * (1 + give.wobble))
    const wide = 1 / Math.sqrt(tall)
    mesh.scale.set(size * wide, size * tall, size * wide)
    // About its lowest point, as pressed, so its base stays where it stands as it stretches.
    mesh.position.y = lowest * size * (1 - tall)
  }

  return {
    object: root,
    paint(frame, m, nest, shift = { x: 0, y: 0 }, hidden = false, cut = null) {
      head.visible = !hidden
      const R = frame.head?.r ?? nest.r
      const at = frame.head ?? { x: nest.x, y: nest.y }
      // How high its centre stands over the floor, in heads: under 1 it is pressed onto it by its weight. Read from how
      // tall its outline stands, not from where its head is: a soft head sinks into its own body as it lands, while the
      // body it is drawn as only squashes a little.
      const floor = nest.y + nest.r - 1
      const top = (floor - (topOf(frame, at.y - R) + shift.y)) / R
      // Diving, it goes down through the opening, round and unpressed: the floor is not under it there.
      const diving = cut?.by === "circle"
      const high = diving ? top - 1 : highOf(top)
      through.value = diving ? 1 : 0
      if (diving) floorZ.value = root.getWorldPosition(new THREE.Vector3()).z
      hole.visible = diving
      if (diving) hole.scale.setScalar((cut.nest.r / R) * size)
      const x = ((at.x + shift.x - nest.x) / R) * size
      head.position.set(x, (diving ? high : Math.max(0, high)) * size, 0)
      hole.position.x = diving ? ((cut.nest.x - nest.x) / R) * size : 0
      // Its shape: made again when its look turns it into another.
      const made = SHAPES_3D[m.shape as keyof typeof SHAPES_3D] ?? null
      const name = made ? m.shape : "sphere"
      if (name !== shapeName) {
        shapeName = name
        solid = made ? made.build() : sphereSolid()
        patches = patchesOf(name as AgentShape)
        const old = geometry
        geometry = mesh.geometry = geometryOf(THREE, solid, surfaceOf(solid.base, patches))
        drawn = ""
        old.dispose()
        shaped = ""
      }
      // The way its front faces, turned as its look is, for its tones where it is flat-sided.
      const [fx, fy, fz] = solid.front ?? [0, 0, 1]
      frontWay.value.copy(turnedBy(made ? { ...m, rotateX: 0, rotateZ: 0 } : m, fx, fy, fz))
      const moment: Moment3D = { frame, m, high: diving ? 1 : Math.max(0.02, high), diving, cut }
      const shape = [name, diving ? "round" : high.toFixed(4), m.body, m.rotateX, m.rotateY, m.rotateZ].join(" ")
      if (shape !== shaped) {
        shaped = shape
        const out = geometry.getAttribute("position").array as Float32Array
        if (made?.press) made.press(out, solid, moment)
        else press(out, solid.base, moment.high, m)
        if (made) upright(out, m)
        geometry.getAttribute("position").needsUpdate = true
        geometry.computeVertexNormals()
        geometry.computeBoundingSphere()
        lowest = Infinity
        for (let i = 1; i < out.length; i += 3) lowest = Math.min(lowest, out[i]!)
      }
      springs(m, high, lowest)
      if (m.tail && !partTried && makeTail) {
        partTried = true
        part = makeTail(THREE, material, size)
        if (part) head.add(part.object)
      }
      if (part) {
        part.object.visible = m.tail
        if (m.tail) part.paint(moment)
      }

      // Its marks, drawn again when its shape or its texture changes.
      const look = { texture: m.texture, size: m.textureSize, wobble: m.textureWobble }
      const surfaceKey = JSON.stringify([shapeName, look])
      if (surfaceKey !== drawn) {
        drawn = surfaceKey
        const placed = drawSurface(marksCanvas, look, patches)
        placed.forEach((r, i) => rows[i]!.set(...r))
        marked.value = m.texture === "none" ? 0 : 1
        marks.dispose()
        marks = marksNode.value = marksTexture()
      }
      const key = `${m.paint} ${m.shade} ${m.depth} ${m.textureColour} ${m.textureOpacity}`
      if (key !== lookKey) {
        lookKey = key
        tone.dark.value.copy(linear(THREE, m.paint, -1, m.shade))
        tone.lit.value.copy(linear(THREE, m.paint, 0, m.shade))
        tone.b0.value.copy(linear(THREE, m.paint, -0.5 * m.depth, m.shade))
        tone.b2.value.copy(linear(THREE, m.paint, 0.35 * m.depth, m.shade))
        depth.value = m.depth
        tone.steps.forEach((step, i) => step.copy(linear(THREE, m.paint, i / TONE_STEPS - 1, m.shade)))
        const inked = inkOf(m)
        ink.dark.value.copy(toned(THREE, inked, -1, m.shade))
        ink.lit.value.copy(toned(THREE, inked, 0, m.shade))
        ink.b0.value.copy(toned(THREE, inked, -0.5 * m.depth, m.shade))
        ink.b2.value.copy(toned(THREE, inked, 0.35 * m.depth, m.shade))
        ink.steps.forEach((step, i) => step.copy(toned(THREE, inked, i / TONE_STEPS - 1, m.shade)))
      }

      // The face, drawn again only when it changed.
      const faceKey = JSON.stringify([frame.eyes, frame.brows, frame.faceHidden, m.eyeColour, m.eyeRim, m.eyeRimColour, m.pupils, m.browColour, m.paint, m.shade])
      if (faceKey === painted) return
      painted = faceKey
      // A turned face is drawn about 0,0; an unturned one where it is on the box, about the head.
      const o = frame.faceTransform ? { x: 0, y: 0 } : at
      drawFace(ctx, frame, m, o, R)
      face.needsUpdate = true
    },
    dispose() {
      root.removeFromParent()
      geometry.dispose()
      part?.dispose()
      material.dispose()
      hole.geometry.dispose()
      marks.dispose()
      holeMaterial.dispose()
      face.dispose()
    },
  }
}

/**
 * The sphere: a round head of radius 1, one point at each pole and none doubled where a ring closes, so nothing shows a
 * seam once its normals are worked out from its shape. Its face is laid by where each point is.
 */
function sphereSolid(): Solid3D {
  const rest: number[] = []
  rest.push(0, 1, 0)
  for (let i = 1; i < RINGS; i++) {
    const theta = (Math.PI * i) / RINGS
    for (let j = 0; j < ROUND; j++) {
      const phi = (2 * Math.PI * j) / ROUND
      rest.push(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi))
    }
  }
  rest.push(0, -1, 0)
  const at = (i: number, j: number) => 1 + (i - 1) * ROUND + (((j % ROUND) + ROUND) % ROUND)
  const bottom = 1 + (RINGS - 1) * ROUND
  const index: number[] = []
  for (let j = 0; j < ROUND; j++) index.push(0, at(1, j), at(1, j + 1))
  for (let i = 1; i < RINGS - 1; i++) {
    for (let j = 0; j < ROUND; j++) index.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1))
  }
  for (let j = 0; j < ROUND; j++) index.push(at(RINGS - 1, j), bottom, at(RINGS - 1, j + 1))
  const base = new Float32Array(rest)
  return { base, rest: base, index }
}

/** A solid as three.js geometry: its points (pressed every moment), what its face is laid by, and its triangles. */
function geometryOf(THREE: Three, solid: Solid3D, surface: Float32Array) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(solid.base), 3))
  geometry.setAttribute("rest", new THREE.BufferAttribute(solid.rest, 3))
  geometry.setAttribute("surface", new THREE.BufferAttribute(surface, 4))
  geometry.setAttribute("facing", new THREE.BufferAttribute(solid.facing ?? new Float32Array(solid.base.length / 3), 1))
  geometry.setIndex(solid.index)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * A shape stood upright on its base: its tip toward you or away (`rotate-x`) and its roll (`rotate-z`) taken back out,
 * its turn kept, and set down where its lowest point was. The SVG draws a tipped shape resting in its nest as in a
 * tunnel; on a flat tile a firm block rests on its base, not on an edge (2026-12-08). The sphere is not changed: it is
 * round, so tipping it only turns its face.
 */
function upright(out: Float32Array, m: SphereMotion) {
  if (!m.rotateX && !m.rotateZ) return
  const [ax, az] = [m.rotateX, m.rotateZ].map((d) => (d * Math.PI) / 180) as [number, number]
  const [cx, sx, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(az), Math.sin(az)]
  let [was, now] = [Infinity, Infinity]
  for (let i = 0; i < out.length; i += 3) {
    const [x3, y3, z2] = [out[i]!, out[i + 1]!, out[i + 2]!]
    was = Math.min(was, y3)
    // Back through Z, then through X: the order they were turned in, undone.
    const x1 = x3 * cz + y3 * sz
    const y2 = -x3 * sz + y3 * cz
    const y0 = y2 * cx + z2 * sx
    const z1 = -y2 * sx + z2 * cx
    out[i] = x1
    out[i + 1] = y0
    out[i + 2] = z1
    now = Math.min(now, y0)
  }
  for (let i = 1; i < out.length; i += 3) out[i] = out[i]! + (was - now)
}

/** A way turned as its look says, in the SVG's order: Y, then X, then Z. */
function turnedBy(m: SphereMotion, x: number, y: number, z: number) {
  const [ax, ay, az] = [m.rotateX, m.rotateY, m.rotateZ].map((d) => (d * Math.PI) / 180) as [number, number, number]
  const x1 = x * Math.cos(ay) + z * Math.sin(ay)
  const z1 = -x * Math.sin(ay) + z * Math.cos(ay)
  const y2 = y * Math.cos(ax) - z1 * Math.sin(ax)
  return { x: x1 * Math.cos(az) - y2 * Math.sin(az), y: x1 * Math.sin(az) + y2 * Math.cos(az), z: y * Math.sin(ax) + z1 * Math.cos(ax) }
}

/** The top of the outline the SVG draws, px: its highest point where it is drawn point by point, else its head's. */
function topOf(frame: SphereFrame, round: number): number {
  if (/[AaCcQqSsTt]/.test(frame.body)) return round
  const ys = (frame.body.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 1)
  return ys.length ? Math.min(...ys) : round
}

/** How high its centre stands, in heads, when its top stands `top` heads over the floor: pressed, it swells as it sinks. */
function highOf(top: number): number {
  if (top >= 2) return top - 1
  let [lo, hi] = [0.02, 1]
  if (lo + swollen(lo) >= top) return lo
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (mid + swollen(mid) < top) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** The radius a round head of radius 1 swells to, so that what is left of it over a floor `high` below its centre is
 * as much as the whole: it keeps its volume as it is pressed. */
function swollen(high: number): number {
  if (high >= 1) return 1
  const whole = 4 / 3
  const kept = (r: number) => (4 / 3) * r ** 3 - ((r - high) ** 2 * (3 * r - (r - high))) / 3
  let [lo, hi] = [1, 3]
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (kept(mid) < whole) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/**
 * The body pressed onto a floor `high` (heads) below its centre: turned as its look says, swollen to keep its volume and
 * sagging low down, what passes the floor laid on it, and the rim where it meets the floor rounded by its material.
 */
export function press(out: Float32Array, rest: Float32Array, high: number, m: SphereMotion) {
  const body = (m.body in RIM ? m.body : "jelly") as keyof typeof RIM
  const sunk = Math.max(0, 1 - high)
  const r = swollen(high)
  // Its rim softens in as it sinks, from none at the first touch, so nothing jumps as it lands or springs.
  const k = RIM[body] * Math.min(1, sunk / RIM_IN) ** 2
  const sag = SAG[body] * sunk
  // Turned in the SVG's order: Y, then X, then Z.
  const [ax, ay, az] = [m.rotateX, m.rotateY, m.rotateZ].map((d) => (d * Math.PI) / 180) as [number, number, number]
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
  // Laid on the floor softly: a smooth step from the floor to the surface, `k` wide, set so its lowest point touches.
  const soft = (s: number) => (s + Math.sqrt(s * s + k * k)) / 2
  const lowest = soft(high - r)
  // Clear of the floor it is round: nothing presses it.
  const free = high >= 1
  for (let i = 0; i < rest.length; i += 3) {
    const [x0, y0, z0] = [rest[i]!, rest[i + 1]!, rest[i + 2]!]
    const x1 = x0 * cy + z0 * sy
    const z1 = -x0 * sy + z0 * cy
    const y2 = y0 * cx - z1 * sx
    const z2 = y0 * sx + z1 * cx
    const x3 = x1 * cz - y2 * sz
    const y3 = x1 * sz + y2 * cz
    // Swollen, and fuller the lower it is.
    const wide = r * (1 + sag * (1 - y3) * 0.5)
    const y = y3 * r
    out[i] = x3 * wide
    out[i + 2] = z2 * wide
    out[i + 1] = free ? y3 : -high + soft(y + high) - lowest
  }
}

/** The face of `frame` on the canvas, as the SVG paints it (`agent.tsx`): its px about `o`, the head `R` px in radius
 * filling the canvas. */
function drawFace(ctx: CanvasRenderingContext2D, f: SphereFrame, m: SphereMotion, o: { x: number; y: number }, R: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, FACE_PX, FACE_PX)
  if (f.faceHidden) return
  const k = FACE_PX / (2 * R)
  ctx.setTransform(k, 0, 0, k, FACE_PX / 2 - o.x * k, FACE_PX / 2 - o.y * k)
  ctx.lineCap = ctx.lineJoin = "round"
  const colours = agentColours(m)
  const css = (c: string) => rgbCss(c)
  const iris = eyeColours(m)[m.eyeColour]
  const eye = m.pupils === "dot" ? colours.light : iris
  for (const e of f.eyes) {
    ctx.save()
    ctx.translate(e.x, e.y)
    ctx.save()
    ctx.clip(new Path2D(e.lids))
    if (e.outline) {
      // A shaped eye: filled, its pupil and catchlight cut to it, and its rim stroked over its edge.
      const shape = new Path2D(e.outline)
      ctx.fillStyle = css(eye)
      ctx.fill(shape)
      ctx.save()
      ctx.clip(shape)
      if (e.pupil) disc(ctx, e.pupil, css(iris))
      if (e.shine) disc(ctx, e.shine, css(colours.light))
      ctx.restore()
      if (e.rim) {
        ctx.strokeStyle = css(colours[m.eyeRimColour] ?? colours.shade)
        ctx.lineWidth = e.rim
        ctx.stroke(shape)
      }
    } else {
      disc(ctx, { x: 0, y: 0, r: e.r }, css(eye))
      if (e.pupil) disc(ctx, e.pupil, css(iris))
      if (e.shine) disc(ctx, e.shine, css(colours.light))
    }
    ctx.restore()
    if (e.lid) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(0, 0, Math.max(0, e.lid.hood), 0, 2 * Math.PI)
      ctx.clip()
      ctx.fillStyle = css(colours.paint)
      ctx.fill(new Path2D(e.lid.band))
      ctx.strokeStyle = css(colours.deep)
      ctx.lineWidth = e.lid.width
      ctx.stroke(new Path2D(e.lid.edge))
      ctx.restore()
    }
    ctx.restore()
  }
  for (const b of f.brows ?? []) {
    const c = css(colours[m.browColour])
    const p = new Path2D(b.d)
    if (b.width === null) {
      ctx.fillStyle = c
      ctx.fill(p)
    } else {
      ctx.strokeStyle = c
      ctx.lineWidth = b.width
      ctx.stroke(p)
    }
  }
}

function disc(ctx: CanvasRenderingContext2D, c: { x: number; y: number; r: number }, fill: string) {
  ctx.beginPath()
  ctx.arc(c.x, c.y, Math.max(0, c.r), 0, 2 * Math.PI)
  ctx.fillStyle = fill
  ctx.fill()
}

// ── colours: the agent's CSS, worked out, so 3D paints exactly what the SVG does ────────────────────────────────────

type Oklch = { l: number; c: number; h: number }

/** One of the agent's CSS colours as OKLCH: `oklch(l c h)`, or `color-mix(in oklch, <colour>, black|white n%)` as
 * `toneCss` and `agentColours` write them; anything else black. */
function oklchOf(css: string): Oklch {
  const mix = /^color-mix\(in oklch,\s*(.+),\s*(black|white)\s+([\d.]+)%\)$/.exec(css.trim())
  if (mix) {
    const base = oklchOf(mix[1]!)
    const a = Number(mix[3]) / 100
    // Black and white have no hue, so the mix keeps the colour's, and moves its lightness and chroma.
    return { l: base.l * (1 - a) + (mix[2] === "white" ? a : 0), c: base.c * (1 - a), h: base.h }
  }
  const lch = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec(css.trim())
  if (lch) return { l: Number(lch[1]), c: Number(lch[2]), h: Number(lch[3]) }
  const hex = /^#([0-9a-f]{6})$/i.exec(css.trim())
  if (hex) return srgbToOklch(parseInt(hex[1]!.slice(0, 2), 16) / 255, parseInt(hex[1]!.slice(2, 4), 16) / 255, parseInt(hex[1]!.slice(4, 6), 16) / 255)
  return { l: 0, c: 0, h: 0 }
}

/** OKLCH to linear sRGB, clipped to it. */
function linearOf({ l, c, h }: Oklch): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const clip = (n: number) => Math.min(1, Math.max(0, n))
  return [
    clip(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S),
    clip(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S),
    clip(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S),
  ]
}

const encode = (n: number) => (n <= 0.0031308 ? 12.92 * n : 1.055 * n ** (1 / 2.4) - 0.055)
const decode = (n: number) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)

function srgbToOklch(r: number, g: number, b: number): Oklch {
  const [R, G, B] = [decode(r), decode(g), decode(b)]
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { l: L, c: Math.hypot(A, Bb), h: ((Math.atan2(Bb, A) * 180) / Math.PI + 360) % 360 }
}

/** A CSS colour of the agent's as the canvas takes it. */
export function rgbCss(css: string): string {
  const [r, g, b] = linearOf(oklchOf(css)).map((n) => Math.round(encode(n) * 255))
  return `rgb(${r} ${g} ${b})`
}

/** The paint `paint` in `tone`, as `toneCss` mixes it, as a linear colour for three.js. */
function linear(THREE: Three, paint: string, tone: number, shade: number) {
  return toned(THREE, oklchOf(agentColours({ paint, shade } as SphereMotion).paint), tone, shade)
}

/**
 * Its marks' ink, as the SVG mixes it (`agent.tsx`): the paint lighter or darker by their opacity, its hue and chroma
 * kept, for light, shade and deep; any other colour mixed into the paint by it.
 */
function inkOf(m: SphereMotion): Oklch {
  const colours = agentColours(m)
  const body = oklchOf(colours.paint)
  const op = m.textureOpacity
  if (m.textureColour === "light") return { ...body, l: body.l + 0.45 * op }
  if (m.textureColour === "shade" || m.textureColour === "deep") return { ...body, l: body.l - (m.textureColour === "deep" ? 0.55 : 0.35) * op }
  const named = oklchOf(colours[m.textureColour] ?? colours.light)
  if (op >= 0.995) return named
  const turn = ((((named.h - body.h) % 360) + 540) % 360) - 180
  return { l: body.l + (named.l - body.l) * op, c: body.c + (named.c - body.c) * op, h: body.h + turn * op }
}

/** A colour in `tone`, as `toneCss` mixes it, as a linear colour for three.js. */
function toned(THREE: Three, base: Oklch, tone: number, shade: number) {
  // Rounded to a whole percent, as `toneCss` writes it.
  const a = Math.min(100, Math.round(Math.abs(tone) * shade * 100)) / 100
  const toned = tone < 0 ? { l: base.l * (1 - a), c: base.c * (1 - a), h: base.h } : { l: base.l * (1 - a) + a, c: base.c * (1 - a), h: base.h }
  const [r, g, b] = linearOf(toned)
  return new THREE.Color(r, g, b)
}
