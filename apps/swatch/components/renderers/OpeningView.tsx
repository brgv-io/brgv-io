'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { RINGS, RING_PICKED, TERRAINS, activeOf, buildTerrain, openingOn, shownRing, stationsOf, type BuiltTerrain, type Framing, type Opening, type OpeningBeat, type PlayedOpening, type Shot } from '@brgv/cards'
import { LIGHT, cssOnto, light, makeSand, makeTiles, openStage, SAND_CLEAR, sandBedded, sandUnder, sheetCorners, undersideOf, type Stage } from '@brgv/loom'
import { Loading } from '@brgv/logo/loading'
import { Logo } from '@brgv/logo/react'
import { colourOf } from '@brgv/thread'
import { Button } from '@brgv/thread/ui/button'
import { Slider } from '@brgv/thread/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@brgv/thread/ui/toggle-group'
import { useSandField } from '@/lib/field'

type TerrainName = keyof typeof TERRAINS
const NAMES = Object.keys(TERRAINS) as TerrainName[]

const NO_3D = '3D can’t run in this browser.'
const REDUCED = '(prefers-reduced-motion: reduce)'
/** How long the loading screen is seen before the opening starts, in seconds: its word typed, its cursor blinking. */
const LOAD = 0.9
/** How long the loading screen takes to fade once the opening has started, in seconds. */
const LEAVE = 0.42
/** How long one tile takes to come up as the land builds, in seconds. */
const RISE = 0.6
/** How long the frame goes on drawing after the opening ends, in seconds, so the first station's tile finishes rising. */
const AFTER = 1.2
/** The active state of the first station's tile, as the home shows it: the Ring's, as its page shows it. */
const ACTIVE = activeOf(shownRing(RINGS.ring, RING_PICKED))
/** What the beats are called on the frame. */
const BEAT: Record<OpeningBeat, string> = { logo: 'Logo', tilt: 'Tilt', top: 'Top view', fall: 'Fall', station: 'First station' }

/** An opening, seen at work: a saved terrain opened with it, from the loading screen to the first station. The logo
 * is the live logo, laid into the world by the camera, so it is pushed in on and left behind as anything in the world
 * is. Which terrain it opens is the frame's own choice, at its top left; so are the play button, the time line and
 * Replay under it, which stop the opening anywhere so a beat's framing can be set: a change to a control is seen at
 * once on the frame it is stopped at. The frame's Speed slows it. Asked for less motion, it rests on the first
 * station until it is played. */
export function OpeningView({ data }: { data: unknown }) {
  const opening = data as Opening
  const [name, setName] = useState<TerrainName>('home')
  const built = useMemo(() => buildTerrain(TERRAINS[name]), [name])
  return (
    <div className="absolute inset-0">
      <OpeningPlay key={name} built={built} made={name} opening={opening} shot={TERRAINS[name].shots[1]} />
      <div className="absolute top-3 left-3 flex items-center gap-2">
        <span aria-hidden="true" className="type-caption text-muted-foreground">Terrain</span>
        <ToggleGroup type="single" variant="outline" aria-label="Terrain opened" value={name} onValueChange={next => next && setName(next as TerrainName)}>
          {NAMES.map(n => <ToggleGroupItem key={n} value={n} className="type-mono">{n}</ToggleGroupItem>)}
        </ToggleGroup>
      </div>
    </div>
  )
}

function OpeningPlay({ built, made, opening, shot }: { built: BuiltTerrain; made: string; opening: Opening; shot: Shot }) {
  const host = useRef<HTMLDivElement>(null)
  const logo = useRef<HTMLDivElement>(null)
  const loader = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  /** The opening as it is now, read when the frame lays it out. */
  const held = useRef(opening)
  /** Where the opening is, in seconds (before 0 the loading screen is still up), and whether it is running. */
  const clock = useRef({ t: -LOAD, playing: true })
  const player = useRef({ lay() {}, seek(_t: number) {}, toggle() {}, replay() {} })
  const [shown, setShown] = useState<{ t: number; beat: OpeningBeat | 'load'; playing: boolean; long: number }>({ t: 0, beat: 'load', playing: true, long: 1 })
  useEffect(() => {
    held.current = opening
    player.current.lay()
  }, [opening])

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

  // The tiles, and the opening played over them.
  useEffect(() => {
    const [box, mark, load] = [host.current, logo.current, loader.current]
    if (!stage || !box || !mark || !load) return
    const { surface } = built
    const tiles = makeTiles(stage, surface, { width: built.width, thickness: built.thickness, skin: built.skin, ground: 'world-ground' }, colourOf)
    stage.scene.add(tiles.object)
    const removeLight = light(stage, 1, LIGHT.bounce)
    const stations = stationsOf(surface.length, built.skin.length)
    const tile = Math.floor(stations.first / built.skin.length)
    const reduced = window.matchMedia(REDUCED)
    const drawing = mark.querySelector('svg')
    const view = drawing?.viewBox.baseVal
    /** Where the loading screen's word is on the frame: the logo's own drawing, within the terminal's. */
    const wordOf = (): Framing | undefined => {
      const typed = load.querySelector('svg')
      const [within, frame] = [typed?.viewBox.baseVal, box.getBoundingClientRect()]
      if (!typed || !within || !view || !within.width || !frame.width || !frame.height) return undefined
      const at = typed.getBoundingClientRect()
      const k = at.width / within.width
      const [x, y] = [at.left + (view.x - within.x) * k + (view.width * k) / 2 - frame.left, at.top + (view.y - within.y) * k + (view.height * k) / 2 - frame.top]
      return { x: (x - frame.width / 2) / (frame.width / 2), y: -(y - frame.height / 2) / (frame.height / 2), wide: (view.width * k) / frame.width }
    }
    /** The opening laid out for the frame as it is now. */
    const laid = (): PlayedOpening => {
      const [width, height] = [box.clientWidth, box.clientHeight]
      // The logo is laid out as wide as it is seen once pushed in on, so it is drawn sharp there.
      mark.style.width = `${Math.round(held.current.logo.fill * Math.min(width, height))}px`
      return openingOn(held.current, { surface, plan: built.plan, width: built.width, stations, shot, aspect: width / Math.max(1, height), word: wordOf() })
    }
    let plan = laid()
    // The build's own clock as last drawn, and whether the first station's tile is lit.
    let [building, lit, frame, last, told] = [Infinity, false, 0, 0, 0]
    const lay = () => {
      plan = laid()
      building = Infinity
    }
    const tell = () => {
      const t = clock.current.t
      setShown({ t: Math.min(plan.long, Math.max(0, t)), beat: t < 0 ? 'load' : plan.at(t).beat, playing: clock.current.playing, long: plan.long })
    }
    const draw = () => {
      const t = clock.current.t
      const height = box.clientHeight
      const seen = plan.at(t)
      stage.look(seen.from, seen.at, seen.up)
      // The land builds from the first station round, starting as it comes into the frame.
      const since = t - plan.cues.build
      if (since <= 0 || since < building) {
        tiles.play('build', { from: stations.first - built.skin.length / 2, reach: surface.length, rise: RISE, spread: Math.max(0, plan.cues.built - plan.cues.build - RISE) })
        tiles.step(0)
      }
      if (since > 0) tiles.step(since)
      building = since
      // The first station's tile lights before the fall, a place to fall to.
      if (t >= plan.cues.light !== lit && ACTIVE) {
        lit = !lit
        tiles.activate(lit ? { ...ACTIVE, tile } : null, { reduced: !clock.current.playing || reduced.matches })
      }
      tiles.ride(stations.first)
      tiles.watch(null)
      // The logo, where the camera sees it; out of sight once it has left by the top of the frame.
      const tall = view && view.width ? (plan.logo.wide * view.height) / view.width : plan.logo.wide / 3
      const corners = sheetCorners(plan.logo.at, plan.logo.right, plan.logo.up, plan.logo.wide, tall).map(p => stage.onScreen(p))
      const inSight = t >= 0 && corners.every(c => c !== null) && corners.some(c => c!.y > -height / 4)
      mark.style.visibility = inSight ? 'visible' : 'hidden'
      if (inSight) mark.style.transform = cssOnto(mark.offsetWidth, mark.offsetHeight, corners as { x: number; y: number }[])
      load.style.opacity = String(1 - Math.min(1, Math.max(0, t / LEAVE)))
      load.style.visibility = t < LEAVE ? 'visible' : 'hidden'
      box.dataset.t = t.toFixed(2)
      box.dataset.beat = t < 0 ? 'load' : seen.beat
      stage.render()
    }
    const step = (now: number) => {
      // The frame's Speed slows the opening, as it slows every motion in the frame.
      const slow = Number(getComputedStyle(box).getPropertyValue('--slow')) || 1
      const dt = last ? Math.min(0.1, (now - last) / 1000) / slow : 0
      last = now
      clock.current.t += dt
      if (clock.current.t >= plan.long + AFTER) clock.current.playing = false
      draw()
      if (now - told > 100 || !clock.current.playing) {
        told = now
        tell()
      }
      frame = clock.current.playing ? requestAnimationFrame(step) : 0
    }
    const run = () => {
      if (frame) return
      last = 0
      frame = requestAnimationFrame(step)
    }
    player.current = {
      lay() {
        lay()
        draw()
        tell()
      },
      seek(t) {
        clock.current = { t, playing: false }
        draw()
        tell()
      },
      toggle() {
        const ended = clock.current.t >= plan.long
        clock.current = { t: ended ? -LOAD : clock.current.t, playing: !clock.current.playing || ended }
        if (clock.current.playing) run()
        tell()
      },
      replay() {
        clock.current = { t: -LOAD, playing: true }
        run()
      },
    }
    // Asked for less motion, it rests on the first station until it is played.
    if (reduced.matches) clock.current = { t: plan.long, playing: false }
    draw()
    tell()
    if (clock.current.playing) run()
    const resized = new ResizeObserver(() => player.current.lay())
    resized.observe(box)
    return () => {
      cancelAnimationFrame(frame)
      resized.disconnect()
      player.current = { lay() {}, seek() {}, toggle() {}, replay() {} }
      removeLight()
      tiles.dispose()
      delete box.dataset.t
      delete box.dataset.beat
    }
  }, [stage, built, shot])

  // The sand under the tiles, once a worker has made its field.
  const field = useSandField(true, made, built.path, built.surface, built.sand.range)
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

  return (
    <div className="absolute inset-0 overflow-hidden bg-world-ground">
      <div ref={host} role="img" aria-label="A terrain opened: the logo in space, the land seen from above, then the fall to its first station." hidden={failed} className="absolute inset-0" />
      <div ref={logo} aria-hidden="true" hidden={failed} className="pointer-events-none invisible absolute top-0 left-0 origin-top-left will-change-transform">
        <Logo look="brgv-main" motion="still" still className="block h-auto w-full" />
      </div>
      <div ref={loader} aria-hidden="true" hidden={failed} className="pointer-events-none absolute inset-0">
        <Loading typed label="Opening" />
      </div>
      {failed
        ? <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">{NO_3D}</p>
        : (
          <div className="absolute inset-x-3 bottom-3 flex items-center gap-3">
            <Button size="icon-sm" variant="outline" aria-label={shown.playing ? 'Pause' : 'Play'} onClick={() => player.current.toggle()}>
              {shown.playing ? <Pause /> : <Play />}
            </Button>
            <Slider aria-label="Time in the opening, in seconds" className="flex-1" min={0} max={shown.long} step={0.01} value={[shown.t]} onValueChange={([t]) => t !== undefined && player.current.seek(t)} />
            <span aria-live="off" className="w-36 type-mono text-muted-foreground">{shown.beat === 'load' ? 'Loading' : BEAT[shown.beat]} · {shown.t.toFixed(1)} s</span>
            <Button size="sm" variant="outline" onClick={() => player.current.replay()}><RotateCcw data-icon="inline-start" /> Replay</Button>
          </div>
        )}
    </div>
  )
}
