'use client'
import { useEffect, useRef, useState } from 'react'
import { RINGS, RING_PICKED, activeOf, follower, railShot, shownRing, stationsOf, type BuiltTerrain, type Camera, type Shot } from '@brgv/cards'
import { LIGHT, light, makeSand, makeTiles, openStage, SAND_CLEAR, sandBedded, sandUnder, undersideOf, type Stage } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import { useSandField } from '@/lib/field'

const NO_3D = '3D can’t run in this browser.'
const REDUCED = '(prefers-reduced-motion: reduce)'
/** How long the ride rests at a station before it sets out for the next, in seconds. */
const REST = 1.6
/** The active state of a station's tile, as the home shows it: the Ring's, as its page shows it. */
const ACTIVE = activeOf(shownRing(RINGS.ring, RING_PICKED))

/** A terrain ridden through a camera, as swatch's home rides it: from one station's shot to the next along the
 * camera's rail, easing in and out. The tile of the station it is at, or nearest, shows the active state, as on the home. Left to itself it rests at each station and goes on, round and round; given a
 * station to `rest` at, it rides there and stays, so that station's shot can be framed. `made` names what the terrain
 * is built from, so its sand is made again only when that changes. A change to the camera's numbers or to a shot is
 * seen on the ride as it is; nothing is built again. The frame's Speed slows the ride. Asked for less motion, it
 * rests on the first station; the arrow keys step it on and back. `?3d=off` forces the no-3D message. */
export function RideView({ built, made, camera, shots, rest }: { built: BuiltTerrain; made: string; camera: Camera; shots: readonly Shot[]; rest?: number }) {
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  /** The camera, the shots and the station to rest at as they are now, read by the ride each frame. */
  const held = useRef({ camera, shots, rest })
  const redraw = useRef(() => {})
  const stepBy = useRef((_by: number) => {})
  const goTo = useRef((_station: number) => {})
  useEffect(() => {
    held.current = { camera, shots, rest }
    redraw.current()
  }, [camera, shots, rest])
  useEffect(() => {
    if (rest !== undefined) goTo.current(rest)
  }, [rest, stage])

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

  // The tiles, and the ride round them.
  useEffect(() => {
    const box = host.current
    if (!stage || !box) return
    const { surface } = built
    const tiles = makeTiles(stage, surface, { width: built.width, thickness: built.thickness, skin: built.skin, ground: 'world-ground' }, colourOf)
    tiles.play('none')
    stage.scene.add(tiles.object)
    const removeLight = light(stage, 1, LIGHT.bounce)
    const stations = stationsOf(surface.length, built.skin.length)
    const { apart } = stations
    const first = stations.first + (held.current.rest ?? 0) * apart
    const reduced = window.matchMedia(REDUCED)
    // Where the rider is, unwrapped; the station it left, when, and whether it is on its way or resting.
    let [s, from, to, since, frame, last] = [first, first, first, 0, 0, 0]
    let going = false
    const follows = follower(held.current.camera, s)
    // How long the ride under way takes: a camera's travel a station, a little more for each further one.
    let long = held.current.camera.travel
    // The station whose tile is active now; none before the first.
    let lit: number | null = null
    const show = () => {
      // The tile of the station the ride is at, or nearest, is the active one, as on the home.
      const near = Math.round((s - stations.first) / apart)
      if (near !== lit && ACTIVE) {
        lit = near
        const at = stations.first + near * apart
        const tile = Math.floor((((at % surface.length) + surface.length) % surface.length) / built.skin.length)
        tiles.activate({ ...ACTIVE, tile }, { reduced: reduced.matches })
        box.dataset.active = String(tile)
        if (!frame) { last = 0; frame = requestAnimationFrame(step) }
      }
      const shot = railShot(surface, stations, held.current.shots, held.current.camera, s, follows.at)
      tiles.ride(s)
      tiles.watch(s)
      stage.look(shot.from, shot.at, shot.up)
      stage.render()
      box.dataset.s = (((s % surface.length) + surface.length) % surface.length).toFixed(2)
      box.dataset.behind = (s - follows.at).toFixed(2)
    }
    const step = (now: number) => {
      // The frame's Speed slows the ride, as it slows every motion in the frame.
      const slow = Number(getComputedStyle(box).getPropertyValue('--slow')) || 1
      const dt = last ? Math.min(0.1, (now - last) / 1000) / slow : 0
      last = now
      since += dt
      if (going) {
        const u = Math.min(1, since / long)
        s = from + (to - from) * (10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5)
        if (u >= 1) [going, since] = [false, 0]
      } else if (since > REST && !reduced.matches && held.current.rest === undefined) {
        [going, since, from, to, long] = [true, 0, to, to + apart, held.current.camera.travel]
      }
      // A lag given to a camera that had none starts from where the rider is.
      follows.lag = held.current.camera.lag
      follows.step(s, dt)
      const easing = tiles.step(now / 1000)
      // Cleared first, so that a tile made active while showing can ask for the next frame itself.
      frame = 0
      show()
      if (!frame && !(!going && follows.settled && !easing && (reduced.matches || held.current.rest !== undefined))) frame = requestAnimationFrame(step)
    }
    redraw.current = show
    const rideTo = (next: number) => {
      const far = Math.abs(next - s) / apart
      if (far < 1e-6) return
      [going, since, from, to, long] = [true, 0, s, next, held.current.camera.travel * Math.min(1.75, 1 + 0.225 * Math.max(0, far - 1))]
      if (reduced.matches) [s, going] = [next, false]
      if (!frame) { last = 0; frame = requestAnimationFrame(step) }
    }
    stepBy.current = by => rideTo(to + by * apart)
    // To a station by the shorter way round.
    goTo.current = station => {
      const turns = Math.round((to - stations.first) / apart)
      const count = Math.round(surface.length / apart)
      const ahead = ((((station - turns) % count) + count) % count)
      rideTo(stations.first + (turns + (ahead > count / 2 ? ahead - count : ahead)) * apart)
    }
    const resized = new ResizeObserver(show)
    resized.observe(box)
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      resized.disconnect()
      redraw.current = () => {}
      stepBy.current = () => {}
      goTo.current = () => {}
      removeLight()
      tiles.dispose()
      delete box.dataset.s
      delete box.dataset.behind
      delete box.dataset.active
    }
  }, [stage, built])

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
    redraw.current()
    return () => {
      drawn.dispose()
      delete box.dataset.sand
    }
  }, [stage, built, field])

  return (
    <div className="absolute inset-0" style={{ background: colourOf('world-ground') }}>
      <div
        ref={host}
        role="img"
        aria-label="A terrain ridden from one station’s shot to the next, on its camera’s rail. The arrow keys step on and back."
        hidden={failed}
        tabIndex={0}
        className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        onKeyDown={e => {
          const by = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
          if (!by) return
          e.preventDefault()
          stepBy.current(by)
        }}
      />
      {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">{NO_3D}</p>}
    </div>
  )
}
