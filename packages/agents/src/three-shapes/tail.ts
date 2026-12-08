/**
 * THE TAIL IN 3D (step 2 of the 3D plan, 2026-12-08): the SVG's rubbery tail (`sphere-motion`, `sphereSpine`), for any
 * look with its tail on and of some length, in the body's own material, so it is shaded and dives as the body does.
 *
 * - **Its springs are the SVG's**: a chain of `PIECES` pieces following the head, stepped `STEPS` times a second; each
 *   piece keeps on as it was going (`swing`: its springs' time), is pulled toward its shape as hard as `stiffness`
 *   says, and falls under the gravity of its leap; moving, it straightens along its way and trails behind it, and speed
 *   makes it longer (`stretch`); each piece is its length from the one before, the head leading. A limp tail, as every
 *   look's is now, is only dragged by the head and falls.
 * - **Its shape at rest is the SVG's**: straight back behind the head, a little lower toward its tip. The SVG hides
 *   that behind its page; here there is no page, so a tail with no stiffness to hold it there sinks onto the tile and
 *   lies on it behind its body. It never passes the tile, except going down through its opening as it dives.
 * - **Its girth is the SVG's**: joined to the head by a disc half the head across, a little under the head's out of it
 *   and thinning to `taper` at its tip, each piece a ball and the band between them, as the SVG's chain of discs is.
 *   It leaves the body from its middle; out of a shape that is not round, no wider than the shape's own middle can
 *   hold, so it does not show through its faces.
 *
 * The SVG works out its tail for a moment from the start of the jump it is in, so any moment of it is the same frame;
 * here it lives on the stage's own clock, as the body's give does in `three.ts`. Built once, its points moved every
 * moment.
 */
import type { Moment3D, PartMaker } from "./types.ts"

/** How many pieces the tail is (`sphere-motion`, `PIECES`). */
const PIECES = 12
/** Its springs' steps a second (`sphere-motion`, `DT`), whatever the frame rate. */
const STEPS = 240
const DT = 1 / STEPS
/** A cell and its gap, of a cell: the SVG's field (`react.tsx`, `GEOMETRY`), for how fast is quick. */
const PITCH = (96 + 16) / 96
/** How long a cell takes at the speed that makes it `stretch` longer, s (`sphere-motion`, `QUICK`). */
const QUICK = 0.3
/** The disc it joins the head from, of the head's radius (the SVG's). */
const JOIN = 0.5
/** How wide it is at most where it leaves a shape that is not round, of the shape's half width there. */
const HELD = 0.8
/** How many points round it, how many rings a piece, and how many over its rounded tip. */
const AROUND = 18
const SPAN = 5
const CAP = 4
/** Away longer than this, s (a hidden tab), it starts again from rest rather than catching up. */
const LOST = 0.25
/** How long it is let rest when it starts, s, so it starts lying as it would. */
const SETTLE = 1.2

type V = { x: number; y: number; z: number }
const v = (x: number, y: number, z: number): V => ({ x, y, z })
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => {
  const p = Math.min(1, Math.max(0, t))
  return p * p * (3 - 2 * p)
}

/** The tail's radius at share `u` of the way down it, heads: the SVG's, joined to the head by `JOIN`, at most `most`. */
export function girthOf(u: number, taper: number, most = Infinity): number {
  const girth = (s: number) => lerp(0.8, taper, smooth(s))
  const r = u < 1 / PIECES ? lerp(JOIN, girth(1 / PIECES), u * PIECES) : girth(u)
  return Math.max(0, Math.min(most, r))
}

/** Its springs, in the head's room (y up, z toward its front), heads, on their own clock. */
export interface TailSprings {
  /** Its points: the root, then each piece's end. */
  readonly p: V[]
  /** Moves it on to `now` (s), the root having gone from where it was to `root`; `floor` how low each piece's end may go
   * (its radius over the tile), or null where nothing stops it (diving through its opening). */
  step(now: number, root: V, m: Moment3D["m"], floor: ((i: number) => number) | null): void
}

/** The SVG's tail springs (`sphere-motion`, `step`), stepped in 3D. */
export function tailSprings(): TailSprings {
  let p: V[] = []
  let q: V[] = []
  let was: { root: V; at: number; sim: number } | null = null

  /** One step, the root at `h` going `vel` heads a second. */
  const once = (h: V, vel: V, m: Moment3D["m"], floor: ((i: number) => number) | null) => {
    const pitch = (PITCH * 2) / Math.max(0.1, m.size)
    // The leap's gravity, heads a second a second: its height over its nest in its hang, as the SVG throws it.
    const G = (8 * Math.max(m.height, 0.25) * pitch) / Math.max(0.1, m.hang / 1000) ** 2
    const speed = Math.hypot(vel.x, vel.y, vel.z)
    const quick = Math.min(2, speed / (pitch / QUICK))
    const piece0 = (m.length * 2) / PIECES
    const piece = piece0 * (1 + m.stretch * quick)
    const w = smooth(quick)
    const back = speed > 1e-4 ? v(-vel.x / speed, -vel.y / speed, -vel.z / speed) : v(0, 0, 0)
    const keep = Math.exp(-DT / ((20 + m.swing * 600) / 1000))
    const pull = m.stiffness * 0.08
    const fall = G * DT * DT
    p[0] = h
    for (let i = 1; i <= PIECES; i++) {
      const a = p[i]!
      const b = q[i]!
      // Its shape: back behind the head sitting, a little lower toward its tip; trailing behind it as it goes.
      const rest = v(h.x, h.y - piece0 * i * 0.15, h.z - piece0 * i)
      const trail = v(h.x + back.x * piece * i, h.y + back.y * piece * i, h.z + 0.4)
      const target = v(lerp(rest.x, trail.x, w), lerp(rest.y, trail.y, w), lerp(rest.z, trail.z, w))
      q[i] = a
      p[i] = v(
        a.x + (a.x - b.x) * keep + (target.x - a.x) * pull,
        a.y + (a.y - b.y) * keep + (target.y - a.y) * pull - fall,
        a.z + (a.z - b.z) * keep + (target.z - a.z) * pull,
      )
    }
    // Moving, it straightens: each piece pulled toward the line of the two before it.
    const straighten = (0.05 + 0.25 * m.stiffness) * w
    for (let i = 2; i <= PIECES && straighten > 0; i++) {
      const [a, b, c] = [p[i - 2]!, p[i - 1]!, p[i]!]
      p[i] = v(lerp(c.x, 2 * b.x - a.x, straighten), lerp(c.y, 2 * b.y - a.y, straighten), lerp(c.z, 2 * b.z - a.z, straighten))
    }
    // Each piece its length from the one before, the head leading; and none through the tile.
    for (let i = 1; i <= PIECES; i++) {
      const a = p[i - 1]!
      let c = p[i]!
      const l = Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z)
      if (l > 1e-6) c = v(a.x + ((c.x - a.x) * piece) / l, a.y + ((c.y - a.y) * piece) / l, a.z + ((c.z - a.z) * piece) / l)
      const low = floor?.(i)
      if (low !== undefined && c.y < low) {
        // Laid on the tile, still its length from the one before: as far out along it as that leaves.
        const flat = Math.hypot(c.x - a.x, c.z - a.z)
        const reach = Math.sqrt(Math.max(0, piece * piece - (a.y - low) ** 2))
        c = flat > 1e-9 ? v(a.x + ((c.x - a.x) * reach) / flat, low, a.z + ((c.z - a.z) * reach) / flat) : v(a.x, low, a.z - reach)
        // Lying on it, it stops falling, and drags along it.
        const b = q[i]!
        q[i] = v(lerp(b.x, c.x, 0.15), low, lerp(b.z, c.z, 0.15))
      }
      p[i] = c
    }
  }

  /** Straight back behind the head, as the SVG's sits. */
  const tucked = (h: V, m: Moment3D["m"]) => {
    const piece0 = (m.length * 2) / PIECES
    p = Array.from({ length: PIECES + 1 }, (_, i) => v(h.x, h.y - piece0 * i * 0.15, h.z - piece0 * i))
    q = p.map((a) => ({ ...a }))
  }

  return {
    get p() {
      return p
    },
    step(now, root, m, floor) {
      if (!was || now - was.at > LOST || now < was.at || p.length !== PIECES + 1) {
        tucked(root, m)
        for (let i = 0; i < SETTLE * STEPS; i++) once(root, v(0, 0, 0), m, floor)
        was = { root, at: now, sim: now }
        return
      }
      const span = now - was.at
      const vel = span > 1e-6 ? v((root.x - was.root.x) / span, (root.y - was.root.y) / span, (root.z - was.root.z) / span) : v(0, 0, 0)
      let sim = was.sim
      while (sim + DT <= now) {
        sim += DT
        const k = span > 1e-6 ? (sim - was.at) / span : 1
        once(v(lerp(was.root.x, root.x, k), lerp(was.root.y, root.y, k), lerp(was.root.z, root.z, k)), vel, m, floor)
      }
      p[0] = root
      was = { root, at: now, sim }
    },
  }
}

/** The tube's triangles: a fan closing its root, the bands between its rings, and a fan closing its tip. */
function tubeIndex(rings: number): number[] {
  const index: number[] = []
  const at = (j: number, a: number) => 1 + j * AROUND + (a % AROUND)
  const tip = 1 + rings * AROUND
  for (let a = 0; a < AROUND; a++) index.push(0, at(0, a + 1), at(0, a))
  for (let j = 0; j + 1 < rings; j++) {
    for (let a = 0; a < AROUND; a++) index.push(at(j, a), at(j, a + 1), at(j + 1, a + 1), at(j, a), at(j + 1, a + 1), at(j + 1, a))
  }
  for (let a = 0; a < AROUND; a++) index.push(tip, at(rings - 1, a), at(rings - 1, a + 1))
  return index
}

/** A point of the smooth line through the spine (Catmull-Rom), piece `i`, `t` of the way along it. */
function along(p: V[], i: number, t: number): V {
  const n = p.length - 1
  const get = (k: number): V => {
    if (k < 0) return v(2 * p[0]!.x - p[1]!.x, 2 * p[0]!.y - p[1]!.y, 2 * p[0]!.z - p[1]!.z)
    if (k > n) return v(2 * p[n]!.x - p[n - 1]!.x, 2 * p[n]!.y - p[n - 1]!.y, 2 * p[n]!.z - p[n - 1]!.z)
    return p[k]!
  }
  const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)]
  const t2 = t * t
  const t3 = t2 * t
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
  return v(f(a.x, b.x, c.x, d.x), f(a.y, b.y, c.y, d.y), f(a.z, b.z, c.z, d.z))
}

/**
 * The tube round the spine, into `out` (metres from `origin`, heads): its root closed, a ring every `1/SPAN` of a piece,
 * each as wide as the tail is there, and its tip rounded.
 */
export function tubeOf(out: Float32Array, spine: V[], taper: number, most: number, origin: V, size: number) {
  const n = PIECES * SPAN + 1
  const centres: V[] = []
  for (let i = 0; i < PIECES; i++) for (let s = 0; s < SPAN; s++) centres.push(along(spine, i, s / SPAN))
  centres.push(spine[PIECES]!)
  const radii = centres.map((_, k) => girthOf(k / (n - 1), taper, most))
  // Its way along each ring, and a frame carried along it without twisting.
  const ways = centres.map((_, k) => {
    const [a, b] = [centres[Math.max(0, k - 1)]!, centres[Math.min(n - 1, k + 1)]!]
    const d = v(b.x - a.x, b.y - a.y, b.z - a.z)
    const l = Math.hypot(d.x, d.y, d.z) || 1
    return v(d.x / l, d.y / l, d.z / l)
  })
  const first = ways[0]!
  let N = Math.abs(first.y) < 0.9 ? v(0, 1, 0) : v(1, 0, 0)
  const put = (i: number, p: V) => {
    out[3 * i] = (p.x - origin.x) * size
    out[3 * i + 1] = (p.y - origin.y) * size
    out[3 * i + 2] = (p.z - origin.z) * size
  }
  put(0, centres[0]!)
  const ring = (c: V, T: V, r: number, j: number) => {
    // N square to the way, B square to both: round the ring from N toward B.
    const d = N.x * T.x + N.y * T.y + N.z * T.z
    let nx = N.x - T.x * d
    let ny = N.y - T.y * d
    let nz = N.z - T.z * d
    const l = Math.hypot(nx, ny, nz) || 1
    ;[nx, ny, nz] = [nx / l, ny / l, nz / l]
    N = v(nx, ny, nz)
    const B = v(T.y * nz - T.z * ny, T.z * nx - T.x * nz, T.x * ny - T.y * nx)
    for (let a = 0; a < AROUND; a++) {
      const ang = (2 * Math.PI * a) / AROUND
      const [cs, sn] = [Math.cos(ang) * r, Math.sin(ang) * r]
      put(1 + j * AROUND + a, v(c.x + N.x * cs + B.x * sn, c.y + N.y * cs + B.y * sn, c.z + N.z * cs + B.z * sn))
    }
  }
  centres.forEach((c, k) => ring(c, ways[k]!, radii[k]!, k))
  // Its tip: a ball as wide as the tail is there, a ring at a time over its front, then its point.
  const end = centres[n - 1]!
  const T = ways[n - 1]!
  const r = radii[n - 1]!
  for (let k = 1; k <= CAP; k++) {
    const phi = (k / (CAP + 1)) * (Math.PI / 2)
    ring(v(end.x + T.x * r * Math.sin(phi), end.y + T.y * r * Math.sin(phi), end.z + T.z * r * Math.sin(phi)), T, r * Math.cos(phi), n - 1 + k)
  }
  put(1 + (n + CAP) * AROUND, v(end.x + T.x * r, end.y + T.y * r, end.z + T.z * r))
}

export const tail: PartMaker = (THREE, material, size) => {
  const rings = PIECES * SPAN + 1 + CAP
  const count = 2 + rings * AROUND
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
  geometry.setAttribute("position", position)
  // Nothing of the face is laid on it.
  const rest = new Float32Array(count * 3)
  for (let i = 2; i < rest.length; i += 3) rest[i] = -1
  geometry.setAttribute("rest", new THREE.BufferAttribute(rest, 3))
  geometry.setIndex(tubeIndex(rings))
  const mesh = new THREE.Mesh(geometry, material)
  // Its points move every moment: drawn wherever they are.
  mesh.frustumCulled = false
  mesh.visible = false
  const springs = tailSprings()
  const box = new THREE.Box3()
  const middle = new THREE.Vector3()
  const half = new THREE.Vector3()

  return {
    object: mesh,
    paint(moment) {
      const { m } = moment
      const head = mesh.parent
      if (!head || !m.tail || !(m.length > 0)) {
        mesh.visible = false
        return
      }
      mesh.visible = true
      // Where it leaves the body: the body's middle, as it is pressed and sprung this moment; and how wide it may be there.
      const body = head.children.find((c) => c !== mesh && (c as import("three/webgpu").Mesh).isMesh) as import("three/webgpu").Mesh | undefined
      let most = Infinity
      const at = v(head.position.x / size, head.position.y / size, head.position.z / size)
      if (body) {
        const g = body.geometry
        g.computeBoundingBox()
        box.copy(g.boundingBox!)
        box.min.multiply(body.scale).add(body.position)
        box.max.multiply(body.scale).add(body.position)
        box.getCenter(middle).divideScalar(size)
        box.getSize(half).multiplyScalar(0.5 / size)
        at.x += middle.x
        at.y += middle.y
        at.z += middle.z
        if (m.shape !== "sphere") most = HELD * Math.min(half.x, half.y)
      }
      const r = (i: number) => girthOf(i / PIECES, m.taper, most)
      springs.step(performance.now() / 1000, at, m, moment.diving ? null : r)
      tubeOf(position.array as Float32Array, springs.p, m.taper, most, v(head.position.x / size, head.position.y / size, head.position.z / size), size)
      position.needsUpdate = true
      geometry.computeVertexNormals()
    },
    dispose() {
      mesh.removeFromParent()
      geometry.dispose()
    },
  }
}
