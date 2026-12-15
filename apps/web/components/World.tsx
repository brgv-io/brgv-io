'use client'
/* brgv.io's world, and how it opens: one camera move from the loading screen to the first station.

   The loading screen types brgv at a terminal (CSS, from the first paint). When the world is ready behind it, the
   terminal fades and leaves the word where it was typed: the logo, standing in space. The camera pushes in on it,
   turns down until the home terrain fills the frame from above, far below, falls toward it and settles on the first
   station's shot. The move itself is the cards package's saved opening (`OPENINGS.home`, tuned on swatch's
   /cards/opening/home); this file plays it on the home terrain and lays the logo and the station's card into the
   world through the camera.

   - A key, a press or a scroll during the opening hurries it to its end; nothing is cut.
   - Asked for less motion, there is no opening: the loading screen gives way to the first station.
   - Where 3D can't run, the page is the logo as it was before the world (`Cycle`). */
import { useEffect, useMemo, useRef, useState } from 'react'
import { OPENINGS, RINGS, RING_PICKED, TERRAINS, activeOf, buildTerrain, openingOn, shownRing, stationsOf, type Framing, type PlayedOpening } from '@brgv/cards'
import { LIGHT, cssOnto, light, makeSand, makeTiles, openStage, SAND_CLEAR, sandBedded, sandUnder, sheetCorners, undersideOf, type Stage, type Xyz } from '@brgv/loom'
import { Loading } from '@brgv/logo/loading'
import { Logo } from '@brgv/logo/react'
import { TYPED_MS } from '@brgv/logo/typing'
import { colourOf } from '@brgv/thread'
import { Arrive } from '@brgv/thread/ui/arrive'
import { Cycle } from '@/components/Cycle'
import { useSandField } from '@/lib/field'
import { site } from '@/lib/site'

const REDUCED = '(prefers-reduced-motion: reduce)'
/** After the word is typed the cursor blinks this long before the opening may start, in ms. */
const BEAT = 560
/** The opening waits for the sand this long after the word is typed, in ms; after that the sand joins when it is made. */
const SAND_WAIT = 2500
/** How long one tile takes to come up as the land builds, in seconds. */
const RISE = 0.6
/** How many times faster the opening runs once it is hurried, and how fast it gets there (a share a second). */
const HURRY = 6
const HURRY_EASE = 5
/** The opening is drawn at most 60 times a second: a frame is due this many ms after the one before, and one that
 * comes within `EARLY` ms of that is on time (a 60 Hz screen's frames come a hair early as often as late). On a
 * screen that refreshes 144 or 240 times a second the frames between are not drawn, and the move is no slower: it is
 * timed by the clock, not by the count of frames. */
const FRAME = 1000 / 60
const EARLY = 1
/** How wide the station's card stands on its tile, in metres of the tile's 10, how far over the tile's top its foot
 * is, and how far it hovers: the home's numbers, as swatch's home stands its cards. */
const CARD = { wide: 6, lift: 0.05, hover: 0.5 } as const
/** The active state of the first station's tile: the Ring's, as swatch's home lights its stations. */
const ACTIVE = activeOf(shownRing(RINGS.ring, RING_PICKED))

/** The first station says what the site says of itself: the title, as a heading without its full stop, then the line. */
const [TITLE, LINE] = (([title, line]) => [title!.replace(/\.$/, ''), line!])(site.description.split(/(?<=\.)\s+/, 2))

type Phase = 'load' | 'opening' | 'station'

export function World() {
  const built = useMemo(() => buildTerrain(TERRAINS.home), [])
  const host = useRef<HTMLDivElement>(null)
  const logo = useRef<HTMLDivElement>(null)
  const loader = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const [phase, setPhase] = useState<Phase>('load')
  /** Whether the word is typed and the cursor has blinked after it, and whether the sand has been waited for enough. */
  const [typed, setTyped] = useState(false)
  const [late, setLate] = useState(false)
  /** Whether the loading screen has faded and been taken off the page. */
  const [gone, setGone] = useState(false)
  /** Starts the opening; set once the tiles are made. */
  const start = useRef<(() => void) | null>(null)
  const [made, setMade] = useState(false)
  const redraw = useRef(() => {})

  useEffect(() => {
    const less = window.matchMedia(REDUCED).matches
    const typing = setTimeout(() => setTyped(true), less ? 0 : TYPED_MS + BEAT)
    const waiting = setTimeout(() => setLate(true), less ? 0 : TYPED_MS + SAND_WAIT)
    return () => {
      clearTimeout(typing)
      clearTimeout(waiting)
    }
  }, [])

  useEffect(() => {
    const box = host.current
    if (!box) return
    if (new URLSearchParams(window.location.search).get('3d') === 'off') {
      setFailed(true)
      return
    }
    const canvas = document.createElement('canvas')
    canvas.className = 'world-canvas'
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

  // The tiles, and the opening played over them.
  useEffect(() => {
    const [box, mark, load, stand] = [host.current, logo.current, loader.current, card.current]
    if (!stage || !box || !mark || !stand) return
    const { surface } = built
    const tiles = makeTiles(stage, surface, { width: built.width, thickness: built.thickness, skin: built.skin, ground: 'world-ground' }, colourOf)
    stage.scene.add(tiles.object)
    const removeLight = light(stage, 1, LIGHT.bounce)
    const stations = stationsOf(surface.length, built.skin.length)
    const tile = Math.floor(stations.first / built.skin.length)
    const reduced = window.matchMedia(REDUCED)
    const view = mark.querySelector('svg')?.viewBox.baseVal
    /** Where the loading screen's word is on the frame: the logo's own drawing, within the terminal's. */
    let word: Framing | undefined
    const measure = () => {
      const typing = load?.isConnected ? load.querySelector('svg') : null
      const [within, frame] = [typing?.viewBox.baseVal, box.getBoundingClientRect()]
      if (!typing || !within || !view || !within.width || !frame.width || !frame.height) return
      const at = typing.getBoundingClientRect()
      const k = at.width / within.width
      const [x, y] = [at.left + (view.x - within.x) * k + (view.width * k) / 2 - frame.left, at.top + (view.y - within.y) * k + (view.height * k) / 2 - frame.top]
      word = { x: (x - frame.width / 2) / (frame.width / 2), y: -(y - frame.height / 2) / (frame.height / 2), wide: (view.width * k) / frame.width }
    }
    /** The opening laid out for the frame as it is now. */
    const laid = (): PlayedOpening => {
      const [width, height] = [box.clientWidth, box.clientHeight]
      measure()
      // The logo is laid out as wide as it is seen once pushed in on, so it is drawn sharp there.
      mark.style.width = `${Math.round(OPENINGS.home.logo.fill * Math.min(width, height))}px`
      return openingOn(OPENINGS.home, { surface, plan: built.plan, width: built.width, stations, shot: TERRAINS.home.shots[1], aspect: width / Math.max(1, height), word })
    }
    let plan = laid()
    // Where the opening is, in seconds (null before it starts), how fast it runs, and what has happened on the land.
    let [t, rate, hurried, building, lit, arrived, frame, last, due] = [null as number | null, 1, false, Infinity, false, false, 0, 0, 0]
    /** Stands the station's card on its tile, upright, turned to face the camera, hovering as the home's does. */
    const place = (from: Xyz) => {
      const at = surface.frameAt(stations.first).at
      const flat = { x: from.x - at.x, y: from.y - at.y }
      const long = Math.hypot(flat.x, flat.y) || 1
      // The camera's right as it faces the card, on the level.
      const right: Xyz = { x: -flat.y / long, y: flat.x / long, z: 0 }
      const tall = (CARD.wide * stand.offsetHeight) / Math.max(1, stand.offsetWidth)
      const foot = CARD.lift + CARD.hover + tiles.heightOf(tile)
      const corners = sheetCorners({ x: at.x, y: at.y, z: at.z + foot + tall / 2 }, right, { x: 0, y: 0, z: 1 }, CARD.wide, tall).map(p => stage.onScreen(p))
      if (corners.every(c => c !== null)) stand.style.transform = cssOnto(stand.offsetWidth, stand.offsetHeight, corners as { x: number; y: number }[])
    }
    const draw = () => {
      const at = t ?? 0
      const height = box.clientHeight
      const seen = plan.at(at)
      stage.look(seen.from, seen.at, seen.up)
      // The land builds from the first station round, starting as it comes into the frame.
      const since = at - plan.cues.build
      if (reduced.matches) tiles.play('none')
      else if (since <= 0 || since < building) {
        tiles.play('build', { from: stations.first - built.skin.length / 2, reach: surface.length, rise: RISE, spread: Math.max(0, plan.cues.built - plan.cues.build - RISE) })
        tiles.step(0)
      }
      const easing = since > 0 ? tiles.step(since) : false
      building = since
      // The first station's tile lights before the fall, a place to fall to.
      if (at >= plan.cues.light && !lit && ACTIVE) {
        lit = true
        tiles.activate({ ...ACTIVE, tile }, { reduced: reduced.matches })
      }
      tiles.ride(stations.first)
      tiles.watch(null)
      // The logo, where the camera sees it; out of sight once it has left by the top of the frame.
      const tall = view && view.width ? (plan.logo.wide * view.height) / view.width : plan.logo.wide / 3
      const corners = sheetCorners(plan.logo.at, plan.logo.right, plan.logo.up, plan.logo.wide, tall).map(p => stage.onScreen(p))
      const inSight = t !== null && seen.beat !== 'station' && corners.every(c => c !== null) && corners.some(c => c!.y > -height / 4)
      mark.style.visibility = inSight ? 'visible' : 'hidden'
      if (inSight) mark.style.transform = cssOnto(mark.offsetWidth, mark.offsetHeight, corners as { x: number; y: number }[])
      if (seen.beat === 'station') place(seen.from)
      box.dataset.t = at.toFixed(2)
      box.dataset.beat = t === null ? 'load' : seen.beat
      stage.render()
      return easing
    }
    const step = (now: number) => {
      if (now < due - EARLY) {
        frame = requestAnimationFrame(step)
        return
      }
      // The next frame is due a sixtieth of a second after this one was, so the frames average 60 a second on any
      // screen; after a stall, a sixtieth after now.
      due = now - due < FRAME ? due + FRAME : now + FRAME
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      // Hurried, it runs faster and faster up to `HURRY` times its speed, so it is never a cut.
      rate += ((hurried ? HURRY : 1) - rate) * Math.min(1, dt * HURRY_EASE)
      t = (t ?? 0) + dt * rate
      const easing = draw()
      if (t >= plan.long && !arrived) {
        arrived = true
        leave()
        setPhase('station')
      }
      frame = !arrived || easing ? requestAnimationFrame(step) : 0
    }
    const hurry = (e: Event) => {
      // A key held with command, control or option is the browser's, not a hurry.
      if (e instanceof KeyboardEvent && (e.metaKey || e.ctrlKey || e.altKey)) return
      hurried = true
    }
    const listen = () => {
      for (const type of ['pointerdown', 'keydown', 'wheel'] as const) window.addEventListener(type, hurry, { passive: true })
    }
    const leave = () => {
      for (const type of ['pointerdown', 'keydown', 'wheel'] as const) window.removeEventListener(type, hurry)
    }
    start.current = () => {
      if (t !== null) return
      plan = laid()
      t = reduced.matches ? plan.long : 0
      setPhase('opening')
      listen()
      ;[last, due] = [0, 0]
      frame = requestAnimationFrame(step)
    }
    redraw.current = () => {
      plan = laid()
      building = Infinity
      draw()
    }
    draw()
    setMade(true)
    const resized = new ResizeObserver(() => redraw.current())
    resized.observe(box)
    return () => {
      cancelAnimationFrame(frame)
      resized.disconnect()
      leave()
      start.current = null
      redraw.current = () => {}
      setMade(false)
      removeLight()
      tiles.dispose()
      delete box.dataset.t
      delete box.dataset.beat
    }
  }, [stage, built])

  // The sand under the tiles, once a worker has made its field.
  const field = useSandField(!failed, 'home', built.path, built.surface, built.sand.range)
  useEffect(() => {
    const box = host.current
    if (!stage || !box || !field) return
    const { sand, surface, width, thickness } = built
    const clear = sandUnder(sand, undersideOf(surface, width, thickness), { x: 0, y: 0 }, field.field) + SAND_CLEAR
    const drawn = makeSand(stage, sand, colourOf, field.field)
    drawn.object.position.z = Math.min(sandBedded(sand, field.low, thickness), clear)
    stage.scene.add(drawn.object)
    box.dataset.sand = drawn.object.position.z.toFixed(2)
    stage.render()
    return () => {
      drawn.dispose()
      delete box.dataset.sand
    }
  }, [stage, built, field])

  // The opening starts once the word is typed and the world is behind it: the tiles, and the sand unless it is late.
  useEffect(() => {
    if (typed && made && (field || late)) start.current?.()
  }, [typed, made, field, late])
  // Where 3D can't run there is nothing to wait for but the typing.
  useEffect(() => {
    if (typed && failed) setPhase('station')
  }, [typed, failed])

  const words = (
    <>
      <h1>{TITLE}</h1>
      <p>{LINE}</p>
    </>
  )
  return (
    <>
      {failed
        ? <main><Cycle /></main>
        : (
          <main className="world">
            <div ref={host} className="world-stage" role="img" aria-label="A terrain of tiles on dunes in the dark, seen from its first station" />
            <div ref={logo} className="world-logo" aria-hidden="true">
              <Logo look="brgv-main" motion="still" still />
            </div>
            <div ref={card} className="station" data-here={phase === 'station' || undefined}>
              {phase === 'station' ? <Arrive from="bottom" className="station-words">{words}</Arrive> : <div className="station-words">{words}</div>}
            </div>
          </main>
        )}
      {!gone && (
        <div ref={loader} className="world-loader" aria-hidden="true" data-leaving={phase !== 'load' || undefined} onTransitionEnd={e => e.target === e.currentTarget && setGone(true)}>
          <Loading label="Opening" />
        </div>
      )}
    </>
  )
}
