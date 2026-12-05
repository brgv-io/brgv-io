'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { TWIST_PLACES, build, type Built, type Draw, type Effect, type TwistPlace, type View } from '@brgv/cards'
import { AROUND_SCROLL, LIGHT, glideTo, type Active, light, makeRibbon, makeTiles, metres, openStage, orbitAt, orbitOf, overviewOf, rideAt, rideLength, segmentCount, type DrawnTiles, type Shot, type Stage } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'

const NO_3D = '3D can’t run in this browser.'
const REDUCED = '(prefers-reduced-motion: reduce)'

/** A layout card, built by the world's rules and drawn. In the ride view the page's own scrolling carries the camera
 * along the path: a scrollable layer lies over the canvas, its scroll range the ride's length at `ride.scroll` pixels
 * a metre (two laps of a Möbius strip, to come home on the same face), so touch, wheel, keys and scrollbar all work
 * as they do anywhere. The overview sees it all from above at an angle; a loop, from low down, with the side where it
 * stands on its edge toward the camera. In the around view the same scrolling turns the camera once round the path's
 * middle at the overview's height and distance, to see the shape from every side.
 * A card with problems shows its reasons instead. The stage opens once; a changed card is rebuilt and redrawn on it.
 * The surface is drawn as tiles, one a cell bent onto it, or as one strip (`draw`); tiles can show a trial effect
 * (`effect`), which runs only until it settles.
 * `?3d=off` forces the no-3D message. `?twist=straights` builds with the other place for a twist, only to compare the
 * two in pictures until Bhargav chooses; where a twist happens is a rule, not a control. For pictures and measuring
 * only: `?gap=` leaves that many metres between tiles, `?card=` builds that card (JSON) in place of the page's, and
 * `?measure` keeps the stage on the canvas's box, as `stage`. A platform drawn as a path (a ring) hands in what it built
 * (`made`), with whether its tiles lie flat and its own camera for the ride. */
export function CardView({ data, made: given, active = null }: { data: unknown; made?: Built & { readonly flat?: boolean; readonly shotAt?: ((s: number) => Shot) | null }; active?: Active | null }) {
  const [place, setPlace] = useState<TwistPlace>()
  const [gap, setGap] = useState(0)
  const flat = given?.flat ?? false
  const [instead, setInstead] = useState<unknown>()
  useEffect(() => {
    const search = new URLSearchParams(window.location.search)
    const asked = search.get('twist')
    if (TWIST_PLACES.includes(asked as TwistPlace)) setPlace(asked as TwistPlace)
    const metresApart = Number(search.get('gap'))
    if (metresApart > 0) setGap(metresApart)
    try {
      if (search.has('card')) setInstead(JSON.parse(search.get('card') ?? ''))
    } catch (error: unknown) {
      console.error(error)
    }
  }, [])
  // How the card is shown is swatch's, not the card's, so it is taken off before the card is built.
  const built = useMemo(() => {
    const { view: _, draw: __, effect: ___, ...card } = data as { view?: View; draw?: Draw; effect?: Effect }
    const made: Built & { readonly shotAt?: ((s: number) => Shot) | null } = given && !instead ? given : build(instead ?? card, place)
    return gap ? { ...made, skin: { ...made.skin, gap } } : made
  }, [data, place, gap, instead, given])
  const shown = data as { view?: View; draw?: Draw; effect?: Effect }
  const view: View = shown.view === 'overview' || shown.view === 'around' ? shown.view : 'ride'
  const draw: Draw = shown.draw === 'strip' ? 'strip' : 'tiles'
  const effect: Effect = shown.effect ?? 'none'
  const tiles = useRef<DrawnTiles | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const rider = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)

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
        if (new URLSearchParams(window.location.search).has('measure')) Object.assign(box, { stage: s })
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

  useEffect(() => {
    const box = host.current
    if (!stage || !box || !built.ribbon || !built.surface) return
    const started = performance.now()
    const made = draw === 'tiles'
      ? makeTiles(stage, built.surface, { width: built.ribbon.width, thickness: built.ribbon.thickness, skin: built.skin, ground: 'world-ground', flat }, colourOf)
      : null
    const drawn = made ?? makeRibbon(stage, built.ribbon, built.skin, colourOf)
    Object.assign(box.dataset, { draw, flat: String(flat), drawnIn: (performance.now() - started).toFixed(1), tiles: String(made?.count ?? 0) })
    tiles.current = made
    stage.scene.add(drawn.object)
    // Lit from below too, so a surface that turns over can be seen from underneath.
    const removeLight = light(stage, 1, LIGHT.bounce)
    return () => {
      removeLight()
      drawn.dispose()
      tiles.current = null
    }
  }, [stage, built, draw, flat])

  useEffect(() => {
    const [box, layer, surface, ribbon] = [host.current, rider.current, built.surface, built.ribbon]
    if (!stage || !box || !surface || !ribbon) return
    if (view === 'overview' || !layer) {
      const frame = () => {
        const shot = overviewOf(surface, ribbon.faces.positions, box.clientWidth / Math.max(1, box.clientHeight))
        tiles.current?.ride(0)
        tiles.current?.watch(null)
        stage.look(shot.from, shot.at)
      }
      frame()
      const observer = new ResizeObserver(frame)
      observer.observe(box)
      return () => observer.disconnect()
    }
    // The camera glides toward the distance (or, around, the angle) the scroll asks for, and the loop stops once it is
    // there.
    const { ride } = built
    const reduced = window.matchMedia(REDUCED)
    const around = view === 'around'
    const orbitNow = () => orbitOf(surface, ribbon.faces.positions, box.clientWidth / Math.max(1, box.clientHeight))
    let orbit = around ? orbitNow() : null
    const target = () => (layer.scrollTop / Math.max(1, layer.scrollHeight - layer.clientHeight)) * (around ? 360 : rideLength(surface))
    let [s, frame, last] = [target(), 0, 0]
    const show = () => {
      if (orbit) {
        const shot = orbitAt(orbit, s / 360)
        tiles.current?.ride(0)
        tiles.current?.watch(null)
        stage.look(shot.from, shot.at)
        layer.dataset.turn = s.toFixed(2)
        return
      }
      const shot = built.shotAt?.(s) ?? rideAt(surface, s, ride)
      tiles.current?.ride(s)
      tiles.current?.watch(s)
      stage.look(shot.from, shot.at, shot.up)
      layer.dataset.s = s.toFixed(2)
    }
    const step = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60
      const to = target()
      s = glideTo(s, to, dt, ride.glide, reduced.matches)
      show()
      ;[frame, last] = s === to ? [0, 0] : [requestAnimationFrame(step), now]
    }
    const moved = () => {
      if (!frame) frame = requestAnimationFrame(step)
    }
    show()
    layer.addEventListener('scroll', moved, { passive: true })
    // Around, the camera stands back as far as the canvas's shape needs.
    const observer = new ResizeObserver(() => {
      if (!around) return
      orbit = orbitNow()
      show()
    })
    observer.observe(box)
    return () => {
      cancelAnimationFrame(frame)
      layer.removeEventListener('scroll', moved)
      observer.disconnect()
    }
  }, [stage, built, view, draw])

  // A tile effect plays from where the rider is, and the stage draws each frame only until it settles.
  useEffect(() => {
    const [made, box, layer] = [tiles.current, host.current, rider.current]
    if (!stage || !made || !box) return
    const riding = view === 'ride' && !!layer
    const s = riding ? Number(layer.dataset.s ?? 0) : 0
    const { behind, ahead } = built.ride
    made.play(effect, { reduced: window.matchMedia(REDUCED).matches, from: riding ? s - behind : 0, reach: riding ? 3 * (behind + ahead) : Infinity })
    box.dataset.effect = effect
    let [frame, first] = [0, -1]
    const step = (now: number) => {
      const moving = made.step(now / 1000)
      if (first < 0) first = now
      stage.render()
      Object.assign(box.dataset, { settled: String(!moving), clock: ((now - first) / 1000).toFixed(2) })
      frame = moving ? requestAnimationFrame(step) : 0
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [stage, built, view, draw, effect])

  // A platform's active state: its tiles ease to it, and the stage draws each frame until they are there.
  const activeKey = JSON.stringify(active)
  useEffect(() => {
    const [made, box] = [tiles.current, host.current]
    if (!stage || !made || !box) return
    made.activate(JSON.parse(activeKey) as Active | null, { reduced: window.matchMedia(REDUCED).matches })
    box.dataset.active = activeKey === 'null' ? '' : activeKey
    let frame = 0
    const step = (now: number) => {
      const moving = made.step(now / 1000)
      stage.render()
      box.dataset.activeSettled = String(!moving)
      frame = moving ? requestAnimationFrame(step) : 0
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [stage, built, draw, flat, activeKey])

  const ribbon = built.ribbon
  const label = ribbon
    ? `${draw === 'tiles' ? `${built.skin.lanes * segmentCount(ribbon, built.skin)} ${flat ? 'flat ' : ''}tiles on a path` : 'A ribbon'} ${metres(ribbon.length)} m long and ${metres(ribbon.width)} m wide, in ${built.skin.lanes} ${built.skin.lanes === 1 ? 'lane' : 'lanes'} of ${segmentCount(ribbon, built.skin)} segments`
    : 'Nothing is drawn: the card has problems.'
  const message = failed ? [NO_3D] : built.problems
  const scrolled = view !== 'overview' && !!ribbon && message.length === 0
  const range = view === 'around' ? 360 * AROUND_SCROLL : Math.round((built.surface ? rideLength(built.surface) : (ribbon?.length ?? 0)) * built.ride.scroll)

  return (
    <div className="absolute inset-0" style={{ background: colourOf('world-ground') }}>
      <div ref={host} role="img" aria-label={label} hidden={message.length > 0} data-twist={place} className="absolute inset-0" />
      {scrolled && (
        <ScrollArea key={view} className="absolute! inset-0 [&>[data-slot=scroll-area-viewport]>div]:block! [&>[data-slot=scroll-area-viewport]>div]:h-full"
          viewport={{ ref: rider, role: 'region', 'aria-label': view === 'around' ? 'Turn around the path' : 'Ride along the path', tabIndex: 0, className: 'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset focus-visible:outline-none' }}>
          <div style={{ height: `calc(100% + ${range}px)` }} />
        </ScrollArea>
      )}
      {message.length > 0 && (
        <div className="absolute inset-0 grid place-items-center p-4">
          <ul className="flex max-w-prose flex-col gap-2 text-center type-body text-foreground">
            {message.map(line => <li key={line}>{line}</li>)}
          </ul>
        </div>
      )}
    </div>
  )
}
