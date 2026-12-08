'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { RINGS, RING_PICKED, activeOf, buildRing, shownRing, trialsOf } from '@brgv/cards'
import { LIGHT, flatPlate, light, makeSand, makeTiles, openStage, sandUnder, tileGrid, undersideOf, type DrawnTiles, type Stage, type Xyz } from '@brgv/loom'
import { Loading } from '@brgv/logo/loading'
import { Logo } from '@brgv/logo/react'
import { MIN_MS } from '@brgv/logo/typing'
import { sandRound } from '@brgv/motifs'
import { colourOf } from '@brgv/thread'
import { Arrive } from '@brgv/thread/ui/arrive'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Kbd } from '@brgv/thread/ui/kbd'
import { cn } from '@brgv/thread/lib/utils'
import { HOLDS_MENU } from '@/components/Shell'
import { hrefOf, slugOf } from '@/lib/items'
import { PACKAGES } from '@/packages'

const NO_3D = '3D can’t run in this browser.'
const REDUCED = '(prefers-reduced-motion: reduce)'
/** How long the loading screen takes to fade out. */
const LEAVE_MS = 420
/** A wheel that counts in lines: pixels a line. */
const LINE = 16
/** The ride goes station by station: one scroll gesture is one station. A gesture takes its step once it has
 * scrolled this many pixels. Provisional. */
const STEP_AT = 24
/** Scrolling that pauses this many milliseconds has ended its gesture; a touchpad's momentum after the step is part of
 * the gesture it came from, not a new one. */
const GESTURE_GAP = 180
/** How long the ride from one station to the next takes, in seconds, and how much longer each further station adds,
 * up to `TRAVEL_MOST`. The ride eases in and out (a quintic curve), and keeps its speed when sent on mid-way. */
const TRAVEL = 0.8
const TRAVEL_MORE = 0.18
const TRAVEL_MOST = 1.4
/** A drag let go is thrown on this many seconds of its speed when choosing the station it rides to; it reaches at most
 * one station past the one it was nearest. */
const THROW = 0.25
/** A drag let go this many milliseconds after it last moved has stopped: it carries no speed. */
const STOPPED = 80
/** How wide a package's card stands on its tile, in metres, of the tile's 10; its height follows the card's own shape. */
const CARD_WIDTH = 6
/** How far over its tile's top a card's foot is at rest, in metres. */
const LIFT = 0.05
/** A card in focus hovers this many metres over its tile, rising as its tile comes within `HOVER_REACH` metres of the
 * focus and settling back as it leaves. Provisional. */
const HOVER = 0.5
const HOVER_REACH = 20
/** Once the focus has passed a card's tile, the card fades out over this many metres, before it comes too close. */
const PASS = 8
/** Cards further than this many metres away are not shown; they fade in from `FAR` to `NEAR`. */
const FAR = 44
const NEAR = 30

/** How many places round the ring its underside is measured at, to set the sand under it. */
const SAND_SAMPLES = 72

/** One station a package: where it is on the ring, and where it leads. */
const STATIONS = PACKAGES.filter(pkg => pkg.items.length > 0).map(pkg => ({
  slug: slugOf(pkg),
  name: pkg.name,
  says: pkg.says,
  count: pkg.items.length,
  href: hrefOf(pkg, pkg.items[0]!),
}))

/** Where a point in the world lands on the canvas, in pixels, or null when it is behind the camera. */
function onScreen(stage: Stage, p: Xyz, width: number, height: number): { x: number; y: number; depth: number } | null {
  const camera = stage.camera
  camera.updateMatrixWorld()
  const v = camera.matrixWorldInverse.elements
  const m = camera.projectionMatrix.elements
  const [ex, ey, ez] = [v[0]! * p.x + v[4]! * p.y + v[8]! * p.z + v[12]!, v[1]! * p.x + v[5]! * p.y + v[9]! * p.z + v[13]!, v[2]! * p.x + v[6]! * p.y + v[10]! * p.z + v[14]!]
  const [cx, cy, cw] = [m[0]! * ex + m[4]! * ey + m[8]! * ez + m[12]!, m[1]! * ex + m[5]! * ey + m[9]! * ez + m[13]!, m[3]! * ex + m[7]! * ey + m[11]! * ez + m[15]!]
  if (cw <= 0) return null
  return { x: ((cx / cw + 1) / 2) * width, y: ((1 - cy / cw) / 2) * height, depth: -ez }
}

type Matrix3 = readonly [number, number, number, number, number, number, number, number, number]

const adjugate = (m: Matrix3): Matrix3 => [
  m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
  m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
  m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
]

const times = (a: Matrix3, b: Matrix3): Matrix3 => {
  const c = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) c[3 * i + j]! += a[3 * i + k]! * b[3 * k + j]!
  return c as unknown as Matrix3
}

/** The projective map that takes the unit square's corners to four points, in order round. */
function fromSquare(p: readonly { x: number; y: number }[]): Matrix3 {
  const m: Matrix3 = [p[0]!.x, p[1]!.x, p[2]!.x, p[0]!.y, p[1]!.y, p[2]!.y, 1, 1, 1]
  const a = adjugate(m)
  const [x, y] = [p[3]!.x, p[3]!.y]
  const v = [a[0] * x + a[1] * y + a[2], a[3] * x + a[4] * y + a[5], a[6] * x + a[7] * y + a[8]]
  return times(m, [v[0]!, 0, 0, 0, v[1]!, 0, 0, 0, v[2]!])
}

/** The CSS transform that lays a `width` by `height` box, with its origin at its top left, onto four points on the
 * screen: its top left, top right, bottom right and bottom left. */
function cssOnto(width: number, height: number, corners: readonly { x: number; y: number }[]): string {
  const box = fromSquare([{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }])
  const t = times(fromSquare(corners), adjugate(box))
  const n = t.map(v => v / t[8])
  return `matrix3d(${[n[0], n[3], 0, n[6], n[1], n[4], 0, n[7], 0, 0, 1, 0, n[2], n[5], 0, n[8]].map(v => v!.toFixed(8)).join(',')})`
}

/** Swatch's home: one lane round a ring of tiles, and on every fifth tile a package's card standing, with its name,
 * what it is and a way in. Scrolling (a touchpad, a wheel), dragging or the arrow keys ride the camera round, without
 * start or end, one station a gesture, easing in and out; a drag follows the pointer and, let go, glides on to the
 * card it was thrown toward. Enter opens that package. The cards are thread's, laid
 * into the world by the camera, so they come into view, grow and pass as the tiles do. The ring is the cards
 * package's Ring platform as its page shows it by default (bent tiles half a metre apart, its banking and its camera);
 * the home adds the cards, the camera, the ride and the land: sand in rings (motifs' `sandRound`), the ring lying on
 * its first crest. `?3d=off` forces the no-3D message, with the packages still
 * listed. With no package to ride to, it says so instead. */
export function Home() {
  if (STATIONS.length === 0) return <p className="p-4 type-body">No packages to show.</p>
  return <Ride />
}

function Ride() {
  const router = useRouter()
  const built = useMemo(() => buildRing(RINGS.ring, trialsOf(shownRing(RINGS.ring, RING_PICKED))), [])
  /** The ring's active state as its page shows it; the home moves its tile to the card in view. */
  const homeActive = useMemo(() => activeOf(shownRing(RINGS.ring, RING_PICKED)), [])
  const host = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const board = useRef<HTMLDivElement>(null)
  const tiles = useRef<DrawnTiles | null>(null)
  /** Sends the rider to a station, the shortest way round; set once the ride is running. */
  const goTo = useRef<(station: number) => void>(() => {})
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const [at, setAt] = useState(0)
  const here = STATIONS[at]!
  /** Where along the ring the first card's tile has its middle, which is where the camera's focus rests. */
  const base = built.skin.length / 2
  /** Whether the tiles have built in: the cards come only after. */
  const [ready, setReady] = useState(false)
  /** Draws the ride as it is now; set once the ride is running. */
  const redraw = useRef(() => {})
  /** Whether the loading screen has had its least time: brgv typed whole, then the cursor blinking after it. */
  const [typed, setTyped] = useState(false)
  /** Whether the loading screen has faded out and left. */
  const [gone, setGone] = useState(false)
  const loading = !failed && !(stage && typed)

  // Every visit types brgv and holds the screen its least time. Asked for less motion, the word is there at once, so
  // there is nothing to wait for but the stage.
  useEffect(() => {
    const timer = setTimeout(() => setTyped(true), window.matchMedia(REDUCED).matches ? 0 : MIN_MS)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (loading) return
    const timer = setTimeout(() => setGone(true), LEAVE_MS)
    return () => clearTimeout(timer)
  }, [loading])

  useEffect(() => {
    const box = host.current
    if (!box) return
    if (new URLSearchParams(window.location.search).get('3d') === 'off') {
      setFailed(true)
      return
    }
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'display:block;width:100%;height:100%'
    box.append(canvas)
    let unmounted = false
    let opened: Stage | null = null
    openStage(canvas, { background: colourOf('world-ground') })
      .then(s => {
        if (unmounted) return s.close()
        opened = s
        box.dataset.backend = s.backend
        setStage(s)
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!unmounted) setFailed(true)
      })
    return () => {
      unmounted = true
      opened?.close()
      canvas.remove()
      delete box.dataset.backend
    }
  }, [])

  // The ring, drawn as tiles that rise into place the first time.
  useEffect(() => {
    if (!stage || !typed || !built.ribbon || !built.surface) return
    const made = makeTiles(stage, built.surface, { width: built.ribbon.width, thickness: built.ribbon.thickness, skin: built.skin, ground: 'world-ground', flat: built.flat }, colourOf)
    tiles.current = made
    stage.scene.add(made.object)
    const removeLight = light(stage, 1, LIGHT.bounce)
    made.play('build', { reduced: window.matchMedia(REDUCED).matches, from: base - built.ride.behind, reach: 3 * (built.ride.behind + built.ride.ahead) })
    let frame = 0
    const step = (now: number) => {
      const moving = made.step(now / 1000)
      stage.render()
      frame = moving ? requestAnimationFrame(step) : 0
      if (!moving) setReady(true)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      removeLight()
      made.dispose()
      tiles.current = null
    }
  }, [stage, typed, built, base])

  // The land under the ring: sand whose crests run in rings, the first one under the ring, set as high as it can be
  // with every tile's underside still over it. The ring leans, so its inner edge is what comes nearest the sand.
  useEffect(() => {
    const [box, surface, ribbon] = [host.current, built.surface, built.ribbon]
    if (!stage || !typed || !box || !surface || !ribbon) return
    const frames = Array.from({ length: SAND_SAMPLES }, (_, i) => surface.frameAt((i / SAND_SAMPLES) * surface.length))
    const middle = { x: frames.reduce((sum, f) => sum + f.at.x, 0) / frames.length, y: frames.reduce((sum, f) => sum + f.at.y, 0) / frames.length }
    const sand = sandRound(surface.length / (2 * Math.PI))
    const under = undersideOf(surface, ribbon.width, ribbon.thickness)
    const drawn = makeSand(stage, sand, colourOf)
    drawn.object.position.set(middle.x, middle.y, sandUnder(sand, under, middle))
    stage.scene.add(drawn.object)
    box.dataset.sand = drawn.object.position.z.toFixed(2)
    stage.render()
    return () => {
      drawn.dispose()
      delete box.dataset.sand
    }
  }, [stage, typed, built])

  // The ride: pushes move where the rider is going, the camera glides after it, and once nothing pushes it settles
  // on the nearest station.
  useEffect(() => {
    const [box, pad, cards, surface, ribbon] = [host.current, layer.current, board.current, built.surface, built.ribbon]
    // The ring's own camera, as its page shows it by default: it sees the card on the tile in focus square on.
    const squareOn = built.shotAt
    if (!stage || !box || !pad || !cards || !surface || !ribbon || !squareOn) return
    const grid = tileGrid(surface, ribbon, built.skin)
    const { ride } = built
    const n = STATIONS.length
    const apart = surface.length / n
    const reduced = window.matchMedia(REDUCED)
    const wrap = (s: number) => ((s % surface.length) + surface.length) % surface.length
    const stationOf = (s: number) => ((Math.round((s - base) / apart) % n) + n) % n
    let [s, target, frame] = [base, base, 0]
    /** The ride under way: from where and how fast it set out, to where, when, and for how long. */
    let travel: { from: number; speed: number; to: number; start: number; long: number } | null = null
    /** Where the rider is and how fast it goes, in metres a second, along the travel under way at `now`. */
    const along = (now: number) => {
      if (!travel) return { at: s, speed: 0, done: true }
      const u = Math.min(1, Math.max(0, (now - travel.start) / 1000 / travel.long))
      const { from, speed, to, long } = travel
      // Quintic Hermite from (from, speed, no acceleration) to (to, still, no acceleration).
      const [u2, u3, u4, u5] = [u * u, u ** 3, u ** 4, u ** 5]
      const at = from * (1 - 10 * u3 + 15 * u4 - 6 * u5) + speed * long * (u - 6 * u3 + 8 * u4 - 3 * u5) + to * (10 * u3 - 15 * u4 + 6 * u5)
      const rate = (from * (-30 * u2 + 60 * u3 - 30 * u4) + speed * long * (1 - 18 * u2 + 32 * u3 - 15 * u4) + to * (30 * u2 - 60 * u3 + 30 * u4)) / long
      return { at: u >= 1 ? to : at, speed: u >= 1 ? 0 : rate, done: u >= 1 }
    }
    /** Sends the rider to `to`, along the ring, setting out from where it is at the speed it has. */
    const travelTo = (to: number, speed?: number) => {
      const now = performance.now()
      const going = along(now)
      s = going.at
      target = to
      const distance = to - s
      if (reduced.matches || Math.abs(distance) < 0.01) {
        s = to
        travel = null
      } else {
        const long = Math.min(TRAVEL_MOST, TRAVEL + TRAVEL_MORE * Math.max(0, Math.abs(distance) / apart - 1))
        // Speed the other way, or so much it would overshoot, is not carried.
        let v = speed ?? going.speed
        v = Math.sign(v) !== Math.sign(distance) ? 0 : Math.sign(v) * Math.min(Math.abs(v), (1.5 * Math.abs(distance)) / long)
        travel = { from: s, speed: v, to, start: now, long }
      }
      pad.dataset.riding = ''
      if (!frame) frame = requestAnimationFrame(step)
    }
    /** The station a step from the one the rider is going to, as a place along the unwrapped ring. */
    const stepFrom = (to: number, by: number) => base + (Math.round((to - base) / apart) + by) * apart
    /** The wheel gesture under way: how far it has scrolled toward a step, when it last moved, how hard, and when it
     * took its step (0 before it has). */
    let gesture = { sum: 0, at: 0, size: 0, stepped: 0 }
    /** The station whose tile is active now; -1 before the first. */
    let activeStation = -1
    const tileOf = (station: number) => Math.floor((base + station * apart) / grid.long)
    let held: { id: number; x: number; y: number; at: number; v: number; from: number } | null = null
    const show = () => {
      const shot = squareOn(wrap(s))
      tiles.current?.ride(wrap(s))
      tiles.current?.watch(wrap(s))
      stage.look(shot.from, shot.at, shot.up)
      stage.render()
      const [width, height] = [box.clientWidth, box.clientHeight]
      const near = stationOf(s)
      // The tile of the card in view is the active one: its range takes the active colour and rises round it.
      if (near !== activeStation && homeActive && tiles.current) {
        activeStation = near
        tiles.current.activate({ ...homeActive, tile: tileOf(near) }, { reduced: reduced.matches })
        pad.dataset.active = String(tileOf(near))
        if (!frame) frame = requestAnimationFrame(step)
      }
      ;([...cards.children] as HTMLElement[]).forEach((card, i) => {
        // The card belongs to its tile: it stands upright on the tile's middle, turned about its foot to face the camera
        // so it reads square on however the ring bends. As its tile comes to the focus it rises a little off it and
        // hovers.
        const middleAt = base + i * apart
        // Where the tile's top is under its middle: on the plate when the tiles lie flat, else on the path.
        const f = built.flat ? flatPlate(surface, grid, Math.floor(middleAt / grid.long), 0) : surface.frameAt(middleAt)
        // How far the focus is past the card's tile, the shorter way round: - before it, + past it.
        const past = ((((s - middleAt) % surface.length) + surface.length * 1.5) % surface.length) - surface.length / 2
        const close = Math.max(0, 1 - Math.abs(past) / HOVER_REACH)
        const hover = HOVER * close * close * (3 - 2 * close)
        const tall = (CARD_WIDTH * card.offsetHeight) / Math.max(1, card.offsetWidth)
        const look = { x: shot.from.x - f.at.x, y: shot.from.y - f.at.y, z: shot.from.z - f.at.z }
        const rise = look.x * f.up.x + look.y * f.up.y + look.z * f.up.z
        const flat = { x: look.x - f.up.x * rise, y: look.y - f.up.y * rise, z: look.z - f.up.z * rise }
        // The camera's left as it faces the card: (toward the camera) × up.
        const side = { x: flat.y * f.up.z - flat.z * f.up.y, y: flat.z * f.up.x - flat.x * f.up.z, z: flat.x * f.up.y - flat.y * f.up.x }
        const sideways = Math.hypot(side.x, side.y, side.z) || 1
        // The card's foot is on the tile's top, at its middle, until it hovers.
        const foot = LIFT + hover + (tiles.current?.heightOf(tileOf(i)) ?? 0)
        const point = (across: number, above: number) => ({
          x: f.at.x + (side.x / sideways) * across + f.up.x * (foot + above),
          y: f.at.y + (side.y / sideways) * across + f.up.y * (foot + above),
          z: f.at.z + (side.z / sideways) * across + f.up.z * (foot + above),
        })
        const half = CARD_WIDTH / 2
        const corners = [point(half, tall), point(-half, tall), point(-half, 0), point(half, 0)].map(p => onScreen(stage, p, width, height))
        const middle = onScreen(stage, point(0, tall / 2), width, height)
        const seen = middle && past < PASS && corners.every(Boolean) && middle.depth < FAR
        card.style.visibility = seen ? 'visible' : 'hidden'
        card.inert = !seen
        card.dataset.near = String(i === near)
        card.dataset.hover = hover.toFixed(2)
        if (!seen) return
        card.style.transform = cssOnto(card.offsetWidth, card.offsetHeight, corners as { x: number; y: number }[])
        card.style.opacity = String(Math.min(1, Math.max(0, (FAR - middle.depth) / (FAR - NEAR)), 1 - Math.max(0, past) / PASS))
        card.style.zIndex = String(Math.round(1000 - middle.depth))
      })
      pad.dataset.s = wrap(s).toFixed(2)
      setAt(near)
    }
    const step = (now: number) => {
      let still = !!held
      if (!held) {
        const going = along(now)
        s = going.at
        if (going.done) travel = null
        still = going.done
      }
      const easing = tiles.current?.step(now / 1000) ?? false
      show()
      const done = still && !held && !easing
      frame = done ? 0 : requestAnimationFrame(step)
      if (done) delete pad.dataset.riding
    }
    goTo.current = (station: number) => {
      const from = Math.round((target - base) / apart)
      const ahead = (((station - (((from % n) + n) % n)) % n) + n) % n
      travelTo(base + (from + (ahead > n / 2 ? ahead - n : ahead)) * apart)
    }
    const wheel = (e: WheelEvent) => {
      // A pinch is the browser's zoom, not a push.
      if (e.ctrlKey) return
      e.preventDefault()
      if (held) return
      const pixels = e.deltaMode === 1 ? LINE : e.deltaMode === 2 ? pad.clientHeight : 1
      const delta = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * pixels
      const size = Math.abs(delta)
      const now = e.timeStamp
      const going = travel ? Math.min(1, (performance.now() - travel.start) / 1000 / travel.long) : 1
      // A new gesture: scrolling after a pause, or, once a step has been taken, a push harder than the momentum that
      // follows it (a fresh flick on a touchpad), or another notch of a wheel once the ride is mostly there.
      const fresh = now - gesture.at > GESTURE_GAP
        || (gesture.stepped > 0 && now - gesture.stepped > 250 && size > Math.max(8, gesture.size * 1.4))
        || (gesture.stepped > 0 && going > 0.6 && size >= 50 && size >= gesture.size)
      // Turning back is a new gesture too.
      const back = gesture.sum !== 0 && Math.sign(delta) !== Math.sign(gesture.sum)
      if (fresh || back) gesture = { sum: 0, at: now, size, stepped: 0 }
      gesture.at = now
      gesture.size = size
      if (gesture.stepped) return
      gesture.sum += delta
      if (Math.abs(gesture.sum) < STEP_AT) return
      gesture.stepped = now
      travelTo(stepFrom(target, Math.sign(gesture.sum)))
    }
    const down = (e: PointerEvent) => {
      if (held || (e.pointerType === 'mouse' && e.button !== 0)) return
      pad.setPointerCapture(e.pointerId)
      // Caught mid-ride, the rider stops where it is and follows the pointer.
      s = along(performance.now()).at
      travel = null
      target = s
      held = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, v: 0, from: s }
      pad.dataset.riding = ''
      if (!frame) frame = requestAnimationFrame(step)
    }
    const move = (e: PointerEvent) => {
      if (held?.id !== e.pointerId) return
      const [dx, dy, dt] = [e.clientX - held.x, e.clientY - held.y, Math.max(1, e.timeStamp - held.at) / 1000]
      // Up the screen or to the left is ahead: the ring is pulled toward the rider.
      const d = Math.abs(dy) >= Math.abs(dx) ? -dy : -dx
      held = { ...held, x: e.clientX, y: e.clientY, at: e.timeStamp, v: held.v * 0.4 + (d / dt) * 0.6 }
      s += d / ride.scroll
      target = s
      if (!frame) frame = requestAnimationFrame(step)
    }
    const up = (e: PointerEvent) => {
      if (held?.id !== e.pointerId) return
      const thrown = e.type === 'pointerup' && e.timeStamp - held.at < STOPPED ? held.v / ride.scroll : 0
      // The station it was thrown toward, at most one past the one it began nearest.
      const began = Math.round((held.from - base) / apart)
      const aim = Math.min(began + 1, Math.max(began - 1, Math.round((s + thrown * THROW - base) / apart)))
      held = null
      travelTo(base + aim * apart, thrown)
    }
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const station = stationOf(target)
      const to =
        e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? station + 1
        : e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) ? station - 1
        : /^[1-9]$/.test(e.key) && Number(e.key) <= n ? Number(e.key) - 1
        : null
      if (e.key === 'Enter') {
        e.preventDefault()
        router.push(STATIONS[station]!.href)
        return
      }
      if (to === null) return
      e.preventDefault()
      goTo.current(((to % n) + n) % n)
    }
    redraw.current = show
    const resized = new ResizeObserver(show)
    resized.observe(box)
    show()
    pad.addEventListener('wheel', wheel, { passive: false })
    pad.addEventListener('pointerdown', down)
    pad.addEventListener('pointermove', move)
    pad.addEventListener('pointerup', up)
    pad.addEventListener('pointercancel', up)
    pad.addEventListener('keydown', key)
    // Focused so the arrow keys work at once, but without the focus ring: nobody tabbed here. The ring comes back
    // once the layer loses focus and is tabbed to again.
    pad.dataset.auto = ''
    pad.addEventListener('blur', () => delete pad.dataset.auto, { once: true })
    pad.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
    return () => {
      cancelAnimationFrame(frame)
      resized.disconnect()
      goTo.current = () => {}
      redraw.current = () => {}
      pad.removeEventListener('wheel', wheel)
      pad.removeEventListener('pointerdown', down)
      pad.removeEventListener('pointermove', move)
      pad.removeEventListener('pointerup', up)
      pad.removeEventListener('pointercancel', up)
      pad.removeEventListener('keydown', key)
    }
  }, [stage, built, base, router])

  // Once the tiles are in, the cards arrive on them.
  useEffect(() => {
    if (ready) redraw.current()
  }, [ready])

  const riding = !failed && built.problems.length === 0
  const edge = 'pl-[calc(var(--bar)+1.5rem)] pr-6'

  return (
    <div className="relative h-full overflow-hidden select-none" style={{ background: colourOf('world-ground') }}>
      <div ref={host} role="img" aria-label={`A ring of tiles with a station for each of ${STATIONS.length} packages`} hidden={!riding} className="absolute inset-0" />
      {riding && (
        <div ref={layer} role="region" aria-label="Ride the ring of packages: arrow keys move between stations, Enter opens one" tabIndex={0}
          className="absolute inset-0 cursor-grab touch-none outline-none active:cursor-grabbing focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset data-auto:focus-visible:ring-0" />
      )}
      <div ref={board} hidden={!riding} className="pointer-events-none absolute inset-0 isolate [perspective:none]">
        {ready && STATIONS.map((station, i) => (
          <Card key={station.slug} data-near="false" aria-label={`Station ${i + 1}: ${station.slug}`} role="group"
            className="pointer-events-auto invisible absolute top-0 left-0 w-80 origin-top-left gap-3 opacity-0 transition-opacity duration-(--time-arrive) ease-(--ease-out) will-change-transform data-[near=true]:ring-1 data-[near=true]:ring-ring">
            <Arrive from="bottom" className="flex flex-col gap-3">
            <CardHeader>
              <p className="type-label text-muted-foreground">{String(i + 1).padStart(2, '0')} · {station.count} items</p>
              <CardTitle className="text-foreground" style={{ font: 'var(--type-display)' }}>{station.slug}</CardTitle>
              <CardDescription className="type-body">{station.says}</CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild>
                <Link href={station.href}>Open {station.slug} <ArrowRight data-icon="inline-end" /></Link>
              </Button>
            </CardFooter>
            </Arrive>
          </Card>
        ))}
      </div>

      <header className={cn('pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 pt-6', edge)}>
        <div className="flex items-center gap-3">
          <Logo look="brgv-small" className="h-8 w-auto" />
          <div className="flex flex-col">
            <span className="type-label text-foreground">swatch</span>
            <span className="type-caption text-muted-foreground">brgv’s design system</span>
          </div>
        </div>
        {riding && (
          <p className="hidden items-center gap-2 type-caption text-muted-foreground sm:flex">
            Scroll or drag to ride <Kbd>←</Kbd><Kbd>→</Kbd> stations <Kbd>↵</Kbd> open
          </p>
        )}
      </header>

      <main id="main" tabIndex={-1} className={cn('pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-end gap-6 pb-6 outline-none', edge)}>
        <p aria-live="polite" className="sr-only">Station {at + 1} of {STATIONS.length}: {here.slug}. {here.says}</p>
        <h1 className="sr-only">swatch</h1>
        <nav aria-label="Stations" className="pointer-events-auto">
          <ol className="flex gap-1">
            {STATIONS.map((station, i) => (
              <li key={station.slug}>
                <Button variant="ghost" size="sm" aria-current={i === at ? 'true' : undefined}
                  className="type-label text-muted-foreground aria-[current=true]:text-foreground"
                  onClick={() => (riding ? goTo.current(i) : router.push(station.href))}>
                  <span className="text-muted-foreground">{String(i + 1).padStart(2, '0')}</span> <span className="sr-only sm:not-sr-only">{station.slug}</span>
                </Button>
              </li>
            ))}
          </ol>
        </nav>
      </main>

      {failed && <p className="absolute inset-x-0 top-1/3 text-center type-body text-foreground">{NO_3D}</p>}
      {!gone && !failed && (
        // The whole window, over the wheel menu too: nothing to steer until the ring is here. The menu arrives once it
        // has faded out and gone, so its arrival is seen.
        <div {...{ [HOLDS_MENU]: '' }} aria-hidden={!loading} className={cn('fixed inset-0 z-50 transition-opacity duration-(--time-arrive) ease-(--ease-out)', !loading && 'pointer-events-none opacity-0')}>
          <Loading label="Opening the ring" />
        </div>
      )}
    </div>
  )
}
