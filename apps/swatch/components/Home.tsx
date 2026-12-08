'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { CAMERAS, OPENINGS, RINGS, RING_PICKED, TERRAINS, activeOf, buildTerrain, cameraFor, follower, openingOn, railShot, shownRing, stationsOf, type Framing, type PlayedOpening } from '@brgv/cards'
import { LIGHT, cssOnto, light, makeSand, makeTiles, openStage, SAND_CLEAR, sandBedded, sandUnder, sheetCorners, tileGrid, undersideOf, type DrawnTiles, type Stage } from '@brgv/loom'
import { Loading } from '@brgv/logo/loading'
import { Logo } from '@brgv/logo/react'
import { MIN_MS } from '@brgv/logo/typing'
import { colourOf } from '@brgv/thread'
import { Arrive } from '@brgv/thread/ui/arrive'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Kbd } from '@brgv/thread/ui/kbd'
import { cn } from '@brgv/thread/lib/utils'
import { HOLDS_MENU } from '@/components/Shell'
import { useSandField } from '@/lib/field'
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
/** The ride from one station to the next takes as long as the camera says (its `travel`); each further station adds
 * `TRAVEL_MORE` of that, up to `TRAVEL_MOST` of it. The ride eases in and out (a quintic curve), and keeps its speed when sent on mid-way. */
const TRAVEL_MORE = 0.225
const TRAVEL_MOST = 1.75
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
/** How the tiles build in: one by one from just behind the first card, each `apart` seconds after the one before and
 * `rise` seconds coming up, as far as `reach` metres ahead; the tiles past that come with the last. Provisional. */
const BUILD = { reach: 140, apart: 0.18, rise: 0.9 } as const

/** A card comes into view as the focus nears its tile: it fades in from `FAR` to `NEAR` metres before the tile, along
 * the path. Wherever the camera stands, the card of the station in focus is whole. */
const FAR = 30
const NEAR = 8
/** The opening waits for the sand this long after the loading screen's least time, in ms; after that the sand joins
 * when it is made. */
const SAND_WAIT = 2000
/** How long one tile takes to come up as the land builds during the opening, in seconds. */
const OPEN_RISE = 0.6
/** How many times faster the opening runs once it is hurried, and how fast it gets there (a share a second). */
const HURRY = 6
const HURRY_EASE = 5
/** Whether the opening has played since the page loaded. It plays the first time the home is shown; coming back to
 * the home from a package, the tiles build in under the first card as they did before there was an opening. */
let played = false


/** One station a package: where it is on the ring, and where it leads. */
const STATIONS = PACKAGES.filter(pkg => pkg.items.length > 0).map(pkg => ({
  slug: slugOf(pkg),
  name: pkg.name,
  says: pkg.says,
  count: pkg.items.length,
  href: hrefOf(pkg, pkg.items[0]!),
}))

/** Swatch's home: one lane of tiles round a terrain, and at each station a package's card standing, with its name,
 * what it is and a way in. Scrolling (a touchpad, a wheel), dragging or the arrow keys ride the camera round, without
 * start or end, one station a gesture, easing in and out; a drag follows the pointer and, let go, glides on to the
 * card it was thrown toward. Enter opens that package. The cards are thread's, laid into the world by the camera, so
 * they come into view, grow and pass as the tiles do. The terrain is the cards package's saved Home terrain
 * (`TERRAINS.home`): its path, its tiles and its dunes, whose first crest runs under the path. The home adds the
 * cards, the ride, the Ring's camera and its active tile.
 *
 * The first time it is shown after the page loads, it opens as the cards package's saved opening has it
 * (`OPENINGS.home`): the loading screen fades and leaves the logo standing in space where the word was typed, the
 * camera pushes in on it, turns down until the terrain fills the frame from above, and falls to the first station.
 * The header, the stations and the wheel menu come once it is there. A key, a press or a scroll hurries it; asked for
 * less motion, there is none of it.
 *
 * `?3d=off` forces the no-3D message, with the packages still listed. With no package to ride to, it says so
 * instead. */
export function Home() {
  if (STATIONS.length === 0) return <p className="p-4 type-body">No packages to show.</p>
  return <Ride />
}

function Ride() {
  const router = useRouter()
  /** The saved home terrain, with the world's ride settings for its width. */
  const built = useMemo(() => {
    const land = buildTerrain(TERRAINS.home)
    return { ...land, ribbon: { width: land.width, thickness: land.thickness }, ride: cameraFor(land.width) }
  }, [])
  /** The Ring's active state as its page shows it; the home moves its tile to the card in view. */
  const homeActive = useMemo(() => activeOf(shownRing(RINGS.ring, RING_PICKED)), [])
  const host = useRef<HTMLDivElement>(null)
  /** The logo as the opening shows it, laid into the world, and the loading screen it is left by. */
  const mark = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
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
  const base = stationsOf(built.path.length, built.skin.length, STATIONS.length).first
  /** Whether the tiles have built in: the cards come only after. */
  const [ready, setReady] = useState(false)
  /** Draws the ride as it is now; set once the ride is running. */
  const redraw = useRef(() => {})
  /** Whether the loading screen has had its least time: brgv typed whole, then the cursor blinking after it. */
  const [typed, setTyped] = useState(false)
  /** Whether the loading screen has faded out and left. */
  const [gone, setGone] = useState(false)
  /** Whether this visit plays the opening. */
  const [opens] = useState(() => !played)
  /** Whether the opening has begun, which is when the loading screen gives way, and whether it has reached the first
   * station, which is when the ride takes over. With no opening to play, both from the start. */
  const [begun, setBegun] = useState(!opens)
  const [opened, setOpened] = useState(!opens)
  /** Whether the tiles are made, and whether the sand has been waited for long enough. */
  const [made, setMade] = useState(false)
  const [late, setLate] = useState(false)
  /** Starts the opening; set once the tiles are made. */
  const start = useRef<(() => void) | null>(null)
  /** The world is made behind the loading screen when it opens with the opening, and once the word is typed when not. */
  const go = opens || typed
  const loading = !failed && !(stage && typed && begun)

  // Every visit types brgv and holds the screen its least time. Asked for less motion, the word is there at once, so
  // there is nothing to wait for but the stage.
  useEffect(() => {
    const less = window.matchMedia(REDUCED).matches
    const timer = setTimeout(() => setTyped(true), less ? 0 : MIN_MS)
    const waiting = setTimeout(() => setLate(true), less ? 0 : MIN_MS + SAND_WAIT)
    return () => {
      clearTimeout(timer)
      clearTimeout(waiting)
    }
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

  // The ring, drawn as tiles. With the opening, the opening is played over them and builds them in as the land comes
  // into its frame; without, they rise into place under the first card.
  useEffect(() => {
    if (!stage || !go) return
    const made = makeTiles(stage, built.surface, { width: built.ribbon.width, thickness: built.ribbon.thickness, skin: built.skin, ground: 'world-ground' }, colourOf)
    tiles.current = made
    stage.scene.add(made.object)
    const removeLight = light(stage, 1, LIGHT.bounce)
    const reduced = window.matchMedia(REDUCED)
    let frame = 0
    const [box, logo] = [host.current, mark.current]
    if (!opens || !box || !logo) {
      made.play('build', { reduced: reduced.matches, from: base - built.ride.behind, reach: BUILD.reach, rise: BUILD.rise, spread: (BUILD.reach / built.skin.length) * BUILD.apart })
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
    }

    const { surface } = built
    const stations = stationsOf(built.path.length, built.skin.length, STATIONS.length)
    const tile = Math.floor(base / tileGrid(surface, built.ribbon, built.skin).long)
    const view = logo.querySelector('svg')?.viewBox.baseVal
    /** Where the loading screen's word is on the frame: the logo's own drawing, within the terminal's. */
    let word: Framing | undefined
    const measure = () => {
      const typing = screen.current?.isConnected ? screen.current.querySelector('svg') : null
      const [within, around] = [typing?.viewBox.baseVal, box.getBoundingClientRect()]
      if (!typing || !within || !view || !within.width || !around.width || !around.height) return
      const at = typing.getBoundingClientRect()
      const k = at.width / within.width
      const [x, y] = [at.left + (view.x - within.x) * k + (view.width * k) / 2 - around.left, at.top + (view.y - within.y) * k + (view.height * k) / 2 - around.top]
      word = { x: (x - around.width / 2) / (around.width / 2), y: -(y - around.height / 2) / (around.height / 2), wide: (view.width * k) / around.width }
    }
    /** The opening laid out for the frame as it is now. */
    const laid = (): PlayedOpening => {
      const [width, height] = [box.clientWidth, box.clientHeight]
      measure()
      // The logo is laid out as wide as it is seen once pushed in on, so it is drawn sharp there.
      logo.style.width = `${Math.round(OPENINGS.home.logo.fill * Math.min(width, height))}px`
      return openingOn(OPENINGS.home, { surface, plan: built.plan, width: built.width, stations, shot: TERRAINS.home.shots[1], aspect: width / Math.max(1, height), word })
    }
    let plan = laid()
    // Where the opening is, in seconds (null before it starts), how fast it runs, and what has happened on the land.
    let [t, rate, hurried, building, lit, arrived, last] = [null as number | null, 1, false, Infinity, false, false, 0]
    const draw = () => {
      const at = t ?? 0
      const height = box.clientHeight
      const seen = plan.at(at)
      stage.look(seen.from, seen.at, seen.up)
      // The land builds from the first station round, starting as it comes into the frame.
      const since = at - plan.cues.build
      if (reduced.matches) made.play('none')
      else if (since <= 0 || since < building) {
        made.play('build', { from: base - built.skin.length / 2, reach: surface.length, rise: OPEN_RISE, spread: Math.max(0, plan.cues.built - plan.cues.build - OPEN_RISE) })
        made.step(0)
      }
      if (since > 0) made.step(since)
      building = since
      // The first station's tile lights before the fall, a place to fall to.
      if (at >= plan.cues.light && !lit && homeActive) {
        lit = true
        made.activate({ ...homeActive, tile }, { reduced: reduced.matches })
      }
      made.ride(base)
      made.watch(null)
      // The logo, where the camera sees it; out of sight once it has left by the top of the frame.
      const tall = view && view.width ? (plan.logo.wide * view.height) / view.width : plan.logo.wide / 3
      const corners = sheetCorners(plan.logo.at, plan.logo.right, plan.logo.up, plan.logo.wide, tall).map(p => stage.onScreen(p))
      const inSight = t !== null && seen.beat !== 'station' && corners.every(c => c !== null) && corners.some(c => c!.y > -height / 4)
      logo.style.visibility = inSight ? 'visible' : 'hidden'
      if (inSight) logo.style.transform = cssOnto(logo.offsetWidth, logo.offsetHeight, corners as { x: number; y: number }[])
      box.dataset.t = at.toFixed(2)
      box.dataset.beat = t === null ? 'load' : seen.beat
      stage.render()
    }
    const hurry = (e: Event) => {
      // A key held with command, control or option is the browser's, not a hurry.
      if (e instanceof KeyboardEvent && (e.metaKey || e.ctrlKey || e.altKey)) return
      hurried = true
    }
    const HURRIES = ['pointerdown', 'keydown', 'wheel'] as const
    const leave = () => HURRIES.forEach(type => window.removeEventListener(type, hurry))
    const step = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      // Hurried, it runs faster and faster up to `HURRY` times its speed, so it is never a cut.
      rate += ((hurried ? HURRY : 1) - rate) * Math.min(1, dt * HURRY_EASE)
      t = (t ?? 0) + dt * rate
      draw()
      if (t < plan.long) {
        frame = requestAnimationFrame(step)
        return
      }
      // There: the ride takes over from the shot the opening ends on, and the cards arrive.
      frame = 0
      arrived = true
      played = true
      leave()
      setOpened(true)
      setReady(true)
    }
    start.current = () => {
      if (t !== null) return
      plan = laid()
      t = reduced.matches ? plan.long : 0
      setBegun(true)
      HURRIES.forEach(type => window.addEventListener(type, hurry, { passive: true }))
      last = 0
      frame = requestAnimationFrame(step)
    }
    draw()
    setMade(true)
    const resized = new ResizeObserver(() => {
      if (arrived) return
      plan = laid()
      building = Infinity
      draw()
    })
    resized.observe(box)
    return () => {
      cancelAnimationFrame(frame)
      resized.disconnect()
      leave()
      start.current = null
      setMade(false)
      removeLight()
      made.dispose()
      tiles.current = null
      delete box.dataset.t
      delete box.dataset.beat
    }
  }, [stage, go, opens, built, base, homeActive])

  // The land under the path: the terrain's dunes, whose first crest runs under it, pressed into a bed where the tiles
  // lie. Its field comes from a worker, so the tiles build in at once and the sand follows.
  const field = useSandField(go, 'home', built.path, built.surface, built.sand.range)
  useEffect(() => {
    const box = host.current
    if (!stage || !go || !box || !field) return
    const { sand, surface, ribbon } = built
    const clear = sandUnder(sand, undersideOf(surface, ribbon.width, ribbon.thickness), { x: 0, y: 0 }, field.field) + SAND_CLEAR
    const drawn = makeSand(stage, sand, colourOf, field.field)
    drawn.object.position.z = Math.min(sandBedded(sand, field.low, ribbon.thickness), clear)
    stage.scene.add(drawn.object)
    box.dataset.sand = drawn.object.position.z.toFixed(2)
    redraw.current()
    stage.render()
    return () => {
      drawn.dispose()
      delete box.dataset.sand
    }
  }, [stage, go, built, field])

  // The opening starts once the word is typed and the world is behind it: the tiles, and the sand unless it is late.
  useEffect(() => {
    if (opens && typed && made && (field || late)) start.current?.()
  }, [opens, typed, made, field, late])

  // The ride: pushes move where the rider is going, the camera glides after it, and once nothing pushes it settles
  // on the nearest station. It takes over once the opening has reached the first station.
  useEffect(() => {
    const [box, pad, cards, surface, ribbon] = [host.current, layer.current, board.current, built.surface, built.ribbon]
    if (!stage || !opened || !box || !pad || !cards) return
    const grid = tileGrid(surface, ribbon, built.skin)
    const { ride } = built
    const n = STATIONS.length
    const apart = surface.length / n
    const reduced = window.matchMedia(REDUCED)
    const wrap = (s: number) => ((s % surface.length) + surface.length) % surface.length
    const stationOf = (s: number) => ((Math.round((s - base) / apart) % n) + n) % n
    let [s, target, frame] = [base, base, 0]
    // The camera the terrain is saved with, and the terrain's shot of each station.
    const camera = CAMERAS[TERRAINS.home.camera]
    const shots = Object.values(TERRAINS.home.shots)
    const stations = { first: base, apart }
    const follows = follower(camera, base)
    let last = 0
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
        const long = camera.travel * Math.min(TRAVEL_MOST, 1 + TRAVEL_MORE * Math.max(0, Math.abs(distance) / apart - 1))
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
      const shot = railShot(surface, stations, shots, camera, s, follows.at)
      tiles.current?.ride(wrap(s))
      tiles.current?.watch(wrap(s))
      stage.look(shot.from, shot.at, shot.up)
      stage.render()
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
        // Where the tile's top is under its middle.
        // The card stands straight up, as the camera's horizon is level, however its tile leans or climbs.
        const f = { at: surface.frameAt(middleAt).at, up: { x: 0, y: 0, z: 1 } }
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
        const corners = [point(half, tall), point(-half, tall), point(-half, 0), point(half, 0)].map(p => stage.onScreen(p))
        const middle = stage.onScreen(point(0, tall / 2))
        const seen = middle && past < PASS && past > -FAR && corners.every(Boolean)
        card.style.visibility = seen ? 'visible' : 'hidden'
        card.inert = !seen
        card.dataset.near = String(i === near)
        card.dataset.hover = hover.toFixed(2)
        if (!seen) return
        card.style.transform = cssOnto(card.offsetWidth, card.offsetHeight, corners as { x: number; y: number }[])
        card.style.opacity = String(Math.min(1, Math.max(0, (FAR + past) / (FAR - NEAR)), 1 - Math.max(0, past) / PASS))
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
      // Asked for less motion, the camera is where the rider is.
      if (reduced.matches) follows.reset(s)
      else follows.step(s, last ? (now - last) / 1000 : 0)
      last = now
      show()
      const done = still && !held && !easing && follows.settled
      if (done) last = 0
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
  }, [stage, opened, built, base, router])

  // Once the tiles are in, the cards arrive on them.
  useEffect(() => {
    if (ready) redraw.current()
  }, [ready])

  // A terrain that breaks a rule is drawn all the same, so it is ridden all the same.
  const riding = !failed
  const edge = 'pl-[calc(var(--bar)+1.5rem)] pr-6'

  return (
    <div className="relative h-full overflow-hidden select-none" style={{ background: colourOf('world-ground') }}>
      <div ref={host} role="img" aria-label={`A terrain of tiles with a station for each of ${STATIONS.length} packages`} hidden={!riding} className="absolute inset-0" />
      {riding && opens && !opened && (
        <div ref={mark} aria-hidden="true" className="pointer-events-none invisible absolute top-0 left-0 origin-top-left will-change-transform">
          <Logo look="brgv-main" motion="still" still className="block h-auto w-full" />
        </div>
      )}
      {riding && (
        <div ref={layer} role="region" aria-label="Ride round the packages: arrow keys move between stations, Enter opens one" tabIndex={0}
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

      {/* Until the opening is at the first station there is only the world: the header, the stations and the wheel menu come once it is there. */}
      {riding && !opened && <span {...{ [HOLDS_MENU]: '' }} hidden />}
      <header className={cn('pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 pt-6 transition-opacity duration-(--time-arrive) ease-(--ease-out)', edge, riding && !opened && 'opacity-0')}>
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
        <nav aria-label="Stations" inert={riding && !opened} className={cn('pointer-events-auto transition-opacity duration-(--time-arrive) ease-(--ease-out)', riding && !opened && 'opacity-0')}>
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
        <div ref={screen} {...{ [HOLDS_MENU]: '' }} aria-hidden={!loading} className={cn('fixed inset-0 z-50 transition-opacity duration-(--time-arrive) ease-(--ease-out)', !loading && 'pointer-events-none opacity-0')}>
          <Loading label="Opening the terrain" />
        </div>
      )}
    </div>
  )
}
