/* Draws an element in a family (W-039). The element is drawn first, by whatever draws it: this then paints each of its
   meshes over, from the mesh's own colour and where the mesh sits in the element, and can take the paint off again. So
   one shape has every family, and no element's code knows of them.

   The paint is not lit by the scene's lights: a family is painted light, from one side (`PAINT_LIGHT`). What falls on
   a mesh from the meshes above it is painted too, as if each of those were an egg filling its box.

   No colour is written here. Every tint is one of the brand's colours, by its role, or two of them added as light:
   red and green make the warm light. Tones are mixed in display colours, as paint looks, not in linear light. */
import type { BufferGeometry, InstancedMesh, Material, Mesh, MeshBasicNodeMaterial, Node, Object3D, Vector3 } from 'three/webgpu'
import { THREE_QUARTER } from './element.ts'
import type { FamilyId, FamilyLook } from './families.ts'
import type { ColourOf, Scene3D } from './space.ts'

/** Where the painted light comes from: the left of where an element is first seen from, 38° up. A direction. */
const from = (tilt: number) => ({ x: Math.cos(THREE_QUARTER.turn - 1.41) * Math.cos(tilt), y: Math.sin(THREE_QUARTER.turn - 1.41) * Math.cos(tilt), z: Math.sin(tilt) })
export const PAINT_LIGHT = from(0.66)
/** What one mesh casts on another falls from higher up than the light, so it lies at the foot of what casts it. */
const CAST = from(1.12)

/** The most meshes whose fall on the others is painted: the largest ones. */
const CASTING_MOST = 6
/** A line is drawn along an edge where its two faces turn by this much, in degrees; or by the lesser, where each face
 * is shaded flat, so the turn shows. And the most lines. */
const CREASE = 35
const FACET = 10
const LINES_MOST = 6000
/** How thick a drawn line is, in metres, where that is more than a pixel. */
const LINE = 0.006
/** Dust: grains for each square metre of surface, the most in all, and how wide a grain is, in metres. */
const DUST = { perSquareMetre: 13000, most: 90000, size: 0.005 } as const

export interface Dressed {
  /** Sets the family's own controls. Draw the stage again to see it. */
  set(values: FamilyLook['values']): void
  /** Takes the paint off: every mesh has its own material again, and what was added is gone and freed. */
  undress(): void
}

type Float = Node<'float'>
type Vec3 = Node<'vec3'>

/** Numbers from 0 to 1 that look random and are the same every time, so an element is the same picture twice. */
function steady(seed: number): () => number {
  let at = seed
  return () => ((at = (at * 16807) % 2147483647) - 1) / 2147483646
}

/** The edges of a shape a hand would draw, as the ends of each, one after another: where two faces meet at a bend that
 * shows, and where a face has no other beside it. A bend the shape's normals smooth over is not one, unless sharp. */
function creases(geometry: BufferGeometry): number[] {
  const { index } = geometry
  const at = geometry.getAttribute('position')
  const normals = geometry.getAttribute('normal')
  const corners = index?.count ?? at.count
  type Edge = { readonly ends: number[]; readonly face: number[]; readonly shaded: number[] | null; bends: boolean; met: boolean }
  const edges = new Map<string, Edge>()
  const spot = (i: number) => [at.getX(i), at.getY(i), at.getZ(i)]
  const key = (s: number[]) => s.map(v => Math.round(v * 1e4)).join()
  const turn = (a: number[], b: number[]) => (Math.acos(Math.max(-1, Math.min(1, a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!))) * 180) / Math.PI
  for (let i = 0; i + 2 < corners; i += 3) {
    const of = [0, 1, 2].map(k => (index ? index.getX(i + k) : i + k))
    const [a, b, c] = of.map(spot) as [number[], number[], number[]]
    const [u, v] = [b.map((x, k) => x - a[k]!), c.map((x, k) => x - a[k]!)] as [number[], number[]]
    const across = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]
    const size = Math.hypot(...across)
    if (!(size > 0)) continue
    const face = across.map(x => x / size)
    const three = [a, b, c]
    for (let k = 0; k < 3; k++) {
      const [from, to] = [three[k]!, three[(k + 1) % 3]!]
      const [x, y] = [key(from), key(to)]
      if (x === y) continue
      // The normal the edge is shaded with on this side, at the end both sides name first.
      const first = of[x < y ? k : (k + 1) % 3]!
      const shaded = normals ? [normals.getX(first), normals.getY(first), normals.getZ(first)] : null
      const name = x < y ? `${x} ${y}` : `${y} ${x}`
      const known = edges.get(name)
      if (!known) {
        edges.set(name, { ends: [...from, ...to], face, shaded, bends: false, met: false })
        continue
      }
      const bend = turn(known.face, face)
      known.met = true
      known.bends ||= bend > CREASE || (bend > FACET && (!shaded || !known.shaded || turn(known.shaded, shaded) > FACET / 2))
    }
  }
  return [...edges.values()].filter(edge => edge.bends || !edge.met).flatMap(edge => edge.ends)
}

/** Paints `object`, an element already drawn, in a family. */
export function dress(scene: Scene3D, object: Object3D, look: FamilyLook, colourOf: ColourOf): Dressed {
  const THREE = scene.three
  const T = THREE.TSL
  const { abs, clamp, dot, float, floor, Fn, fract, fwidth, length, max, min, mix, normalize, normalWorld, positionWorld, pow, smoothstep, sRGBTransferEOTF, sRGBTransferOETF, step, uniform, vec2, vec3, vec4 } = T

  object.updateWorldMatrix(true, true)
  const toElement = new THREE.Matrix4().copy(object.matrixWorld).invert()
  const meshes: Mesh[] = []
  object.traverse(each => void ((each as Mesh).isMesh && (each as Mesh).geometry?.getAttribute('position') && meshes.push(each as Mesh)))

  // Each mesh's box, in the element's own space.
  const boxes = new Map<Mesh, { middle: Vector3; half: Vector3 }>()
  const whole = new THREE.Box3()
  for (const mesh of meshes) {
    const box = new THREE.Box3().setFromObject(mesh).applyMatrix4(toElement)
    if (box.isEmpty()) box.makeEmpty().expandByPoint(new THREE.Vector3())
    whole.union(box)
    boxes.set(mesh, { middle: box.getCenter(new THREE.Vector3()), half: box.getSize(new THREE.Vector3()).multiplyScalar(0.5).max(new THREE.Vector3(1e-3, 1e-3, 1e-3)) })
  }
  const foot = whole.isEmpty() ? 0 : whole.min.z

  // ---- the brand's colours, as display colours, and the tints made of them ----
  const shown = (css: string | InstanceType<typeof THREE.Color>) => {
    const c = new THREE.Color(css).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace)
    return new THREE.Vector3(c.r, c.g, c.b)
  }
  const [blue, red, green, violet, white, ground] = (['blue', 'red', 'green', 'violet', 'tile-white', 'world-ground'] as const).map(role => shown(colourOf(role))) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3]
  const both = (a: Vector3, b: Vector3, k: number) => a.clone().addScaledVector(b, k).clampScalar(0, 1)
  const of = (v: Vector3) => vec3(v.x, v.y, v.z)
  /** A display colour as the linear light the picture is kept in, and the same as a whole, opaque pixel. */
  const toLight = (c: Vec3) => sRGBTransferEOTF(c as never) as unknown as Vec3
  const opaque = (c: Vec3) => vec4(toLight(c), 1)
  /** Red and green light together: a warm yellow. */
  const warm = both(red, green, 0.85)
  /** Red with a little green, and most of its white taken out: a burning orange. */
  const ember = both(red, green, 0.36)
  ember.addScalar(-Math.min(ember.x, ember.y, ember.z) * 0.85).clampScalar(0, 1)

  // ---- where a pixel is, in the element's own space, and the marks every family is painted with ----
  const inElement = uniform(new THREE.Matrix4()).onRenderUpdate((_: unknown, self: { value: InstanceType<typeof THREE.Matrix4> }) => void self.value.copy(object.matrixWorld).invert())
  const p = inElement.mul(vec4(positionWorld, 1)).xyz as Vec3
  const n = normalize(inElement.mul(vec4(normalWorld, 0)).xyz) as Vec3
  const light = vec3(PAINT_LIGHT.x, PAINT_LIGHT.y, PAINT_LIGHT.z)
  const above = vec3(CAST.x, CAST.y, CAST.z)

  const hash = Fn(([at]: [Vec3]) => {
    const a = fract(at.mul(vec3(0.1031, 0.103, 0.0973))).toVar()
    a.addAssign(dot(a, a.yxz.add(33.33)))
    return fract(a.x.add(a.y).mul(a.z))
  })
  /** Soft noise from 0 to 1: it is fixed to the element, so it turns with it. */
  const noise = Fn(([at]: [Vec3]) => {
    const i = floor(at).toVar()
    const f = fract(at).toVar()
    const s = f.mul(f).mul(f.mul(-2).add(3)).toVar()
    const h = (x: number, y: number, z: number) => hash(i.add(vec3(x, y, z))) as unknown as Float
    const low = mix(mix(h(0, 0, 0), h(1, 0, 0), s.x), mix(h(0, 1, 0), h(1, 1, 0), s.x), s.y)
    const high = mix(mix(h(0, 0, 1), h(1, 0, 1), s.x), mix(h(0, 1, 1), h(1, 1, 1), s.x), s.y)
    return mix(low, high, s.z)
  }) as unknown as (at: Vec3) => Float
  /** Speckles, and broad uneven washes, each about -1 to 1. */
  const speck = noise(p.mul(120)).mul(0.5).add(noise(p.mul(250).add(7)).mul(0.5)).sub(0.5).mul(2.4) as Float
  const wash = noise(p.mul(5)).mul(0.6).add(noise(p.mul(13).add(3)).mul(0.4)).sub(0.5).mul(2) as Float

  /** Where whoever looks stands, in the element's own space. */
  const eye = inElement.mul(vec4(T.cameraPosition, 1)).xyz as Vec3
  /** How squarely a pixel's surface faces whoever looks, and how far it is from a rounded shape's outline, in metres;
   * far where the surface is flat, whose edges are the shape's own. */
  const facing = abs(dot(normalize(normalWorld), normalize(T.cameraPosition.sub(positionWorld)))) as Float
  const round = smoothstep(0.0002, 0.0012, length(fwidth(normalWorld))) as Float
  /** How many metres a pixel covers, so far from whoever looks. */
  const pixelAt = (far: Float) => far.mul(2).div((T.cameraProjectionMatrix as unknown as { element(i: number): Node<'vec4'> }).element(1).y.mul(T.screenSize.y)) as Float
  const metresPerPixel = pixelAt(length(T.cameraPosition.sub(positionWorld)) as Float)
  const fromOutline = mix(float(9), facing.div(max(length(vec2(T.dFdx(facing), T.dFdy(facing))), 1e-5)).mul(0.5).mul(metresPerPixel), round) as Float

  // ---- what the meshes cast on each other ----
  const casting = [...meshes].sort((a, b) => boxes.get(b)!.half.length() - boxes.get(a)!.half.length()).slice(0, CASTING_MOST)
  const own = new Map<Material, Vector3>()
  const ownColour = (mesh: Mesh) => {
    const material = (Array.isArray(mesh.material) ? mesh.material[0]! : mesh.material) as Material & { color?: InstanceType<typeof THREE.Color> }
    let colour = own.get(material)
    if (!colour) own.set(material, (colour = material.color?.isColor ? shown(material.color) : white.clone()))
    return colour
  }
  type ForObject = { object?: Object3D | null }
  const each = <V,>(start: V, of: (mesh: Mesh) => V) => uniform(start as never).onObjectUpdate((({ object: mesh }: ForObject) => (mesh ? of(mesh as Mesh) : undefined)) as never)
  const NOWHERE = { middle: new THREE.Vector3(), half: new THREE.Vector3(1, 1, 1) }
  const middle = each(new THREE.Vector3(), mesh => (boxes.get(mesh) ?? NOWHERE).middle) as unknown as Vec3
  const half = each(new THREE.Vector3(1, 1, 1), mesh => (boxes.get(mesh) ?? NOWHERE).half) as unknown as Vec3
  const which = each(-1, mesh => casting.indexOf(mesh)) as unknown as Float

  /** What falls on a pixel from each mesh above it: how deep in its fall the pixel is (1 in the middle, 0 at the rim,
   * below 0 outside), and the deepest of them all. */
  const falls = casting.map((mesh, i) => {
    const { middle: c, half: h } = boxes.get(mesh)!
    const q = p.sub(of(c)).div(of(h)) as Vec3
    const toward = normalize(above.div(of(h))) as Vec3
    const along = dot(q, toward).negate() as Float
    const depth = float(1).sub(length(q.add(toward.mul(max(along, 0))))) as Float
    const there = step(0, along).mul(smoothstep(0, 0.03, float(c.z).sub(p.z))).mul(step(0.5, abs(which.sub(i)))) as Float
    return { depth: mix(float(-1), depth, there) as Float, colour: ownColour(mesh) }
  })
  const fall = (falls.length ? falls.map(f => f.depth).reduce((a, b) => max(a, b) as Float) : float(-1)) as Float

  // ---- the light on a pixel: from how its own surface faces, and from where it is on its mesh's whole form ----
  const form = dot(normalize(p.sub(middle).div(half)), light) as Float
  const faced = dot(n, light) as Float
  const brightness = (c: Vec3) => dot(c, vec3(0.3, 0.59, 0.11)) as Float

  const settings: Record<string, { value: number }> = {}
  const setting = (name: string) => {
    const node = uniform(look.values[name] ?? 0)
    settings[name] = node as unknown as { value: number }
    return node as unknown as Float
  }

  /** A family's paint: a pixel's display colour, and the light it gives off, from the mesh's own colour. */
  interface Paint {
    readonly colour: Vec3
    readonly glow?: Vec3
    /** The colour the mesh's own light takes, in a family of one colour. Left out, it keeps its own. */
    readonly lit?: Vec3
    /** Below 0, the pixel is left out. */
    readonly keep?: Float
  }

  const storybook = (): ((base: Vec3) => Paint) => {
    const [grain, edge] = [setting('grain'), setting('edge')]
    return base => {
      const bright = brightness(base)
      const g = speck.mul(grain)
      const t = form.mul(0.78).add(faced.mul(0.4)).add(n.z.mul(0.1)).add(wash.mul(0.14)).add(g.mul(0.4)).sub(float(1).sub(round).mul(0.3))
      const cool = of(blue).mul(bright.add(0.04))
      const deep = mix(base.mul(0.44), cool, 0.2)
      const middling = mix(base.mul(0.78), cool, 0.1)
      const sunny = mix(base.mul(1.12), of(warm), bright.mul(0.8).add(0.04).min(0.5))
      let c = mix(deep, middling, smoothstep(-0.42, 0.02, t)) as Vec3
      c = mix(c, base.mul(1.12), smoothstep(0.18, 0.6, t)) as Vec3
      c = mix(c, sunny, smoothstep(0.72, 1.12, t).mul(0.8)) as Vec3
      c = mix(c, deep, smoothstep(-0.05, 0.24, fall.add(g.mul(0.3)).add(wash.mul(0.05))).mul(0.8)) as Vec3
      // Ragged like crayon: the grain eats into a rounded outline.
      const ragged = noise(p.mul(70)).sub(0.5).mul(1.3).add(speck.mul(0.3)).add(0.45) as Float
      return { colour: c.add(g.mul(bright.mul(0.07).add(0.012))) as Vec3, keep: fromOutline.sub(edge.mul(0.03).mul(max(ragged, 0))) as Float }
    }
  }

  const soft = (): ((base: Vec3) => Paint) => base => {
    const full = clamp(mix(vec3(brightness(base)), base, 1.45), 0, 1) as Vec3
    const t = form.mul(0.75).add(faced.mul(0.4))
    // The shade melts to blue and the light to a warm yellow, with the mesh's own colour between them. A dark mesh
    // takes less of either, so black stays near black.
    const takes = clamp(brightness(base).mul(2.2).add(0.16), 0, 1) as Float
    let c = mix(mix(full, of(blue), takes.mul(0.72)), full, smoothstep(-0.5, 0.42, t)) as Vec3
    c = mix(c, mix(full, of(warm), takes.mul(0.75)), smoothstep(0.42, 1.1, t)) as Vec3
    // Violet and red come up from the foot, and what is above spills its own colour down, the largest last.
    c = mix(c, of(violet), smoothstep(0.3, -0.9, n.z).mul(takes).mul(0.5)) as Vec3
    c = mix(c, mix(of(red), of(warm), 0.45), smoothstep(0.42, 0, p.z.sub(foot)).mul(smoothstep(-0.2, 0.9, form)).mul(takes).mul(0.6)) as Vec3
    for (const f of [...falls].reverse()) c = mix(c, mix(of(f.colour), of(green), 0.25), smoothstep(0, 0.6, f.depth).mul(0.8)) as Vec3
    const rim = pow(float(1).sub(facing), 2.5) as Float
    const shine = pow(max(dot(n, normalize(light.add(normalize(eye.sub(p))))), 0), 26) as Float
    return { colour: mix(c, of(white), rim.mul(0.34).add(shine.mul(0.2)).mul(round)) as Vec3 }
  }

  const soaked = (): ((base: Vec3) => Paint) => base => {
    const t = form.mul(0.7).add(faced.mul(0.42)).add(wash.mul(0.1)).add(brightness(base).sub(0.45).mul(0.3))
    let c = mix(of(red).mul(0.1), of(red).mul(0.72), smoothstep(-0.45, 0.25, t)) as Vec3
    c = mix(c, of(ember), smoothstep(0.05, 0.68, t)) as Vec3
    c = mix(c, mix(of(ember), of(warm), 0.7), smoothstep(0.72, 1.15, t)) as Vec3
    c = mix(c, of(red).mul(0.16), smoothstep(0, 0.45, fall).mul(0.85)) as Vec3
    return { colour: mix(of(ground), c.add(speck.mul(0.012)), smoothstep(-0.12, 0.34, p.z.sub(foot))) as Vec3, lit: of(ember) }
  }

  const ink = both(blue.clone().multiplyScalar(0.55), white, 0.5)
  const lines = (): ((base: Vec3) => Paint) => base => {
    const body = of(blue).mul(mix(0.1, 0.42, smoothstep(-0.4, 1.1, form.add(brightness(base).mul(0.3))))) as Vec3
    // A bend tighter than about two centimetres is an edge a hand would draw, as a hard one is.
    const bend = length(fwidth(normalWorld)).mul(facing).div(metresPerPixel)
    const line = max(float(1).sub(smoothstep(0.55, 1.15, fromOutline.mul(wash.mul(0.12).add(1)).div(max(LINE, metresPerPixel.mul(1.3))))), smoothstep(45, 80, bend).mul(smoothstep(0.35, 0.6, facing)))
    return { colour: mix(body.add(of(blue).mul(smoothstep(0, 1, fall).mul(0.25))), of(ink), line) as Vec3, glow: of(ink).mul(line).mul(0.55) as Vec3, lit: of(ink) }
  }

  // ---- putting the paint on ----
  const added: Object3D[] = []
  const made: { dispose(): void }[] = []
  const was = new Map<Mesh, Mesh['material']>()

  type Painted = MeshBasicNodeMaterial & Record<'outputNode' | 'emissiveNode' | 'positionNode' | 'colorNode', unknown>
  /** The material a mesh's own becomes in the family: its shape, side, colour, see-through and own light are kept. */
  const painted = (paint: (base: Vec3) => Paint, from: Material, mesh: Mesh): Material => {
    const its = from as Material & { color?: InstanceType<typeof THREE.Color>; colorNode?: Node | null; positionNode?: Node | null; flatShading?: boolean; map?: import('three/webgpu').Texture | null; opacityNode?: Node | null; emissive?: InstanceType<typeof THREE.Color>; emissiveIntensity?: number; emissiveNode?: Node | null }
    const material = new THREE.MeshBasicNodeMaterial({ side: from.side, transparent: from.transparent, depthWrite: from.depthWrite, blending: from.blending, fog: false, toneMapped: false }) as unknown as Painted
    Object.assign(material, { flatShading: its.flatShading ?? false, positionNode: its.positionNode ?? null })
    let colour = (its.colorNode ? vec3(its.colorNode as never) : T.color(its.color?.isColor ? its.color : new THREE.Color(1, 1, 1))) as unknown as Vec3
    if (its.map) colour = colour.mul(T.texture(its.map).rgb) as Vec3
    if (from.vertexColors && mesh.geometry.hasAttribute('color')) colour = colour.mul(T.attribute('color', 'vec3')) as Vec3
    if ((mesh as InstancedMesh).instanceColor) colour = colour.mul(T.varyingProperty('vec3', 'vInstanceColor')) as Vec3
    const whole = paint(sRGBTransferOETF(colour) as unknown as Vec3)
    // Light the mesh gives off itself is added to the paint, and goes on to the stage's glow.
    const gives = its.emissiveNode ? (vec3(its.emissiveNode as never) as unknown as Vec3) : its.emissive?.isColor && (its.emissiveIntensity ?? 1) > 0 && its.emissive.getHex() > 0 ? (T.color(its.emissive).mul(its.emissiveIntensity ?? 1) as unknown as Vec3) : null
    const own = gives && whole.lit ? (toLight(whole.lit).mul(brightness(gives)) as Vec3) : gives
    const glow = whole.glow && toLight(clamp(whole.glow, 0, 1) as Vec3)
    const alpha = (from.transparent ? float((its.opacityNode ?? from.opacity) as never) : float(1)) as unknown as Float
    material.outputNode = Fn(() => {
      if (whole.keep) whole.keep.lessThan(0).discard()
      const light = toLight(clamp(whole.colour, 0, 1) as Vec3)
      return vec4(own ? light.add(own) : light, alpha)
    })()
    if (own || glow) material.emissiveNode = own && glow ? own.add(glow) : (own ?? glow)
    made.push(material)
    return material
  }

  /** Calls `give` with each place a mesh is drawn at, in the element's own space: one, or one for each instance. */
  const places = (mesh: Mesh, give: (at: InstanceType<typeof THREE.Matrix4>) => void) => {
    const at = new THREE.Matrix4().multiplyMatrices(toElement, mesh.matrixWorld)
    const many = mesh as InstancedMesh
    if (!many.isInstancedMesh) return give(at)
    const one = new THREE.Matrix4()
    for (let i = 0; i < many.count; i++) {
      many.getMatrixAt(i, one)
      give(one.premultiply(at))
    }
  }

  /** A line along every hard edge, thin and round, which gives off light. */
  const drawLines = () => {
    const ends: number[] = []
    const [a, b] = [new THREE.Vector3(), new THREE.Vector3()]
    const edges = new Map<BufferGeometry, number[]>()
    for (const mesh of meshes) {
      let found = edges.get(mesh.geometry)
      if (!found) edges.set(mesh.geometry, (found = creases(mesh.geometry)))
      const at = found
      places(mesh, place => {
        for (let i = 0; i + 5 < at.length && ends.length < LINES_MOST * 6; i += 6) {
          a.fromArray(at, i).applyMatrix4(place)
          b.fromArray(at, i + 3).applyMatrix4(place)
          ends.push(a.x, a.y, a.z, b.x, b.y, b.z)
        }
      })
    }
    if (!ends.length) return
    const geometry = new THREE.CylinderGeometry(LINE / 2, LINE / 2, 1, 6, 1)
    const material = new THREE.MeshBasicNodeMaterial({ fog: false, toneMapped: false }) as unknown as Painted
    // Never thinner than a pixel, or a line far off would break into dots.
    const wide = max(pixelAt(length(T.cameraPosition.sub(T.modelWorldMatrix.mul(vec4(T.positionLocal, 1)).xyz)) as Float).mul(1.3).sub(LINE).mul(0.5), 0)
    material.positionNode = T.positionLocal.add(T.normalLocal.mul(wide))
    material.outputNode = opaque(of(ink))
    material.emissiveNode = toLight(of(ink).mul(0.55) as Vec3)
    const mesh = new THREE.InstancedMesh(geometry, material as unknown as Material, ends.length / 6)
    const [along, up, turn, size, place] = [new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Matrix4()]
    for (let i = 0; i < mesh.count; i++) {
      a.fromArray(ends, i * 6)
      b.fromArray(ends, i * 6 + 3)
      along.subVectors(b, a)
      const far = along.length()
      turn.setFromUnitVectors(up, along.multiplyScalar(1 / Math.max(far, 1e-9)))
      mesh.setMatrixAt(i, place.compose(a.add(b).multiplyScalar(0.5), turn, size.set(1, far + LINE * 0.6, 1)))
    }
    mesh.name = 'family lines'
    mesh.frustumCulled = false
    made.push(geometry, material, mesh)
    added.push(mesh)
  }

  /** Dust spread evenly over every surface, each grain a small disc that faces whoever looks. The surfaces themselves
   * are drawn unseen, so they hide the dust behind them. */
  const drawDust = () => {
    const random = steady(11)
    const faces: { readonly a: Vector3; readonly b: Vector3; readonly c: Vector3; readonly na: Vector3; readonly nb: Vector3; readonly nc: Vector3; readonly area: number }[] = []
    const cross = new THREE.Vector3()
    let area = 0
    for (const mesh of meshes) {
      const { index } = mesh.geometry
      const [at, normals] = [mesh.geometry.getAttribute('position'), mesh.geometry.getAttribute('normal')]
      const corners = index?.count ?? at.count
      places(mesh, place => {
        const normalPlace = new THREE.Matrix3().getNormalMatrix(place)
        for (let i = 0; i + 2 < corners; i += 3) {
          const [ia, ib, ic] = [0, 1, 2].map(k => (index ? index.getX(i + k) : i + k)) as [number, number, number]
          const [a, b, c] = [ia, ib, ic].map(k => new THREE.Vector3().fromBufferAttribute(at, k).applyMatrix4(place)) as [Vector3, Vector3, Vector3]
          cross.crossVectors(b.clone().sub(a), c.clone().sub(a))
          const size = cross.length() / 2
          if (!(size > 0)) continue
          const [na, nb, nc] = [ia, ib, ic].map(k => (normals ? new THREE.Vector3().fromBufferAttribute(normals, k).applyMatrix3(normalPlace).normalize() : cross.clone().normalize())) as [Vector3, Vector3, Vector3]
          faces.push({ a, b, c, na, nb, nc, area: size })
          area += size
        }
      })
    }
    const count = Math.min(DUST.most, Math.round(area * DUST.perSquareMetre))
    if (!count) return
    const places3 = new Float32Array(count * 3)
    const facing3 = new Float32Array(count * 3)
    const luck = new Float32Array(count)
    // Walked along the faces' areas laid end to end, so each face gets its share.
    let [face, passed, grain] = [0, 0, 0]
    for (const spot = new THREE.Vector3(); grain < count; grain++) {
      const want = ((grain + random()) / count) * area
      while (face < faces.length - 1 && passed + faces[face]!.area < want) passed += faces[face++]!.area
      const f = faces[face]!
      let [u, v] = [random(), random()]
      if (u + v > 1) [u, v] = [1 - u, 1 - v]
      const w = 1 - u - v
      spot.set(0, 0, 0).addScaledVector(f.a, w).addScaledVector(f.b, u).addScaledVector(f.c, v).toArray(places3, grain * 3)
      spot.set(0, 0, 0).addScaledVector(f.na, w).addScaledVector(f.nb, u).addScaledVector(f.nc, v).normalize().toArray(facing3, grain * 3)
      luck[grain] = random()
    }
    const disc = new THREE.CircleGeometry(0.5, 6)
    const geometry = new THREE.InstancedBufferGeometry()
    geometry.setIndex(disc.index)
    geometry.setAttribute('position', disc.getAttribute('position'))
    geometry.setAttribute('grainAt', new THREE.InstancedBufferAttribute(places3, 3))
    geometry.setAttribute('grainFacing', new THREE.InstancedBufferAttribute(facing3, 3))
    geometry.setAttribute('grainLuck', new THREE.InstancedBufferAttribute(luck, 1))
    geometry.instanceCount = count

    const at = T.attribute('grainAt', 'vec3') as unknown as Vec3
    const out = T.attribute('grainFacing', 'vec3') as unknown as Vec3
    const chance = T.attribute('grainLuck', 'float') as unknown as Float
    const spark = step(0.988, chance) as Float
    const toEye = normalize(eye.sub(at)) as Vec3
    const across = normalize(T.cross(vec3(0, 0, 1), toEye)) as Vec3
    const upward = T.cross(toEye, across) as Vec3
    const uneven = noise(at.mul(5)).sub(0.5).mul(2) as Float
    const lit = max(dot(out, light), 0) as Float
    const rim = pow(float(1).sub(abs(dot(out, toEye))), 2) as Float
    const strength = lit.mul(1.1).add(rim).add(0.3).add(uneven.mul(0.12)).mul(chance.mul(0.9).add(0.45)).add(spark.mul(0.9)) as Float
    // One patch catches fire, and only where it rises from the ground it stands on.
    const fire = smoothstep(0.05, 0.45, uneven.add(lit.mul(0.35)).sub(0.12)).mul(smoothstep(0.25, 0.45, at.z.sub(foot))).mul(0.8)
    const tint = mix(mix(mix(of(blue), of(white), 0.45), of(white), chance), of(ember), fire) as Vec3

    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }) as unknown as Painted
    // Never smaller than a pixel, or grains would flicker out as the element turns.
    const reach = max(spark.mul(1.1).add(1).mul(DUST.size), pixelAt(length(eye.sub(at)) as Float).mul(1.2))
    material.positionNode = at.add(across.mul(T.positionGeometry.x.mul(reach))).add(upward.mul(T.positionGeometry.y.mul(reach))).add(out.mul(0.001))
    const seen = T.varying(max(tint.mul(strength), 0) as never) as unknown as Vec3
    material.outputNode = opaque(min(seen, 1) as Vec3)
    const mesh = new THREE.Mesh(geometry, material as unknown as Material)
    mesh.name = 'family dust'
    mesh.frustumCulled = false
    made.push(disc, geometry, material)
    added.push(mesh)
  }

  const unseen = () => {
    const material = new THREE.MeshBasicNodeMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })
    made.push(material)
    return () => material as Material
  }

  const put = (give: (from: Material, mesh: Mesh) => Material) => {
    const known = new Map<string, Material>()
    for (const mesh of meshes) {
      was.set(mesh, mesh.material)
      // Meshes that share a material share its paint, unless they colour it in their own way.
      const one = (from: Material) => {
        const key = `${from.uuid} ${Boolean((mesh as InstancedMesh).instanceColor)} ${mesh.geometry.hasAttribute('color')}`
        let to = known.get(key)
        if (!to) known.set(key, (to = give(from, mesh)))
        return to
      }
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(one) : one(mesh.material)
    }
  }
  const paints: Record<Exclude<FamilyId, 'points'>, () => (base: Vec3) => Paint> = { storybook, soft, soaked, lines }
  if (look.family === 'points') {
    put(unseen())
    drawDust()
  } else {
    const paint = paints[look.family]()
    put((from, mesh) => painted(paint, from, mesh))
    if (look.family === 'lines') drawLines()
  }
  if (added.length) object.add(...added)

  return {
    set(values) {
      for (const [name, node] of Object.entries(settings)) if (values[name] !== undefined) node.value = values[name]
    },
    undress() {
      for (const [mesh, material] of was) mesh.material = material
      for (const each of added) each.removeFromParent()
      for (const each of made) each.dispose()
    },
  }
}
