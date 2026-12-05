'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { buildSphere, type SphereTiles, type SphereView as View } from '@brgv/cards'
import { exposureFor, glideTo, light, makeSphere, metres, openStage, sphereOverview, sphereRide, sphereRoll, UNTURNED, type DrawnSphere, type Stage, type Turn } from '@brgv/loom'
import { colourOf } from '@brgv/thread'

const NO_3D = '3D can’t run in this browser.'
const REDUCED = '(prefers-reduced-motion: reduce)'
/** A wheel that counts in lines: pixels a line. */
const LINE = 16
/** After a drag is let go the sphere rolls on, its speed falling to a third about every `COAST` seconds. Provisional. */
const COAST = 0.35
/** Rolling on slower than this many metres a second, it stops. */
const SLOW = 1
/** A drag let go this many milliseconds after it last moved has stopped: the sphere does not roll on. */
const STOPPED = 80
const ARROWS: Record<string, readonly [ahead: number, left: number]> = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, 1], ArrowRight: [0, -1] }

/** A sphere card, built by the world's rules and drawn as tiles. The camera never moves: the sphere rolls under it,
 * any way and without end, the way it is pushed. A layer over the canvas takes the pushes: scrolling (a touchpad's two
 * fingers, a wheel) and dragging (a finger, a mouse) roll it the way the fingers go, up for ahead, at `ride.scroll`
 * pixels a metre, and the arrow keys roll it a tile a press. Nothing scrolls, so there is no beginning and no end.
 * In the ride view the camera stands on top of the sphere, as it rides a path; the overview sees all of it, and the
 * same pushes roll it, up the picture for ahead.
 * Two trials are swatch's, not the card's: `tiles` lays the tiles flat instead of bent, and `gap` leaves that many
 * metres between them.
 * A card with problems shows its reasons instead. The stage opens once; a changed card is rebuilt and redrawn on it,
 * turned as the last one was. `?3d=off` forces the no-3D message. */
export function SphereView({ data }: { data: unknown }) {
  // How the card is shown is swatch's, not the card's, so it is taken off before the card is built.
  const shown = data as { view?: View; tiles?: SphereTiles; gap?: number }
  const gap = Number(shown.gap) > 0 ? Number(shown.gap) : 0
  const built = useMemo(() => {
    const { view: _, tiles: __, gap: ___, ...card } = data as { view?: View; tiles?: SphereTiles; gap?: number }
    return buildSphere(card, gap)
  }, [data, gap])
  const view: View = shown.view === 'overview' ? 'overview' : 'ride'
  const flat = shown.tiles === 'flat'
  const sphere = useRef<DrawnSphere | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const turner = useRef<HTMLDivElement>(null)
  const turn = useRef<Turn>(UNTURNED)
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
    if (!stage || !box || !built.grid) return
    const started = performance.now()
    const drawn = makeSphere(stage, built.grid, built.skin, colourOf, flat)
    Object.assign(box.dataset, { laid: flat ? 'flat' : 'bent', gap: String(gap), drawnIn: (performance.now() - started).toFixed(1), tiles: String(drawn.count), triangles: String(drawn.triangles) })
    sphere.current = drawn
    stage.scene.add(drawn.object)
    const removeLight = light(stage, exposureFor(stage, colourOf(built.skin.face)))
    return () => {
      removeLight()
      drawn.dispose()
      sphere.current = null
    }
  }, [stage, built, flat])

  useEffect(() => {
    const [layer, grid] = [turner.current, built.grid]
    if (!stage || !layer || !grid) return
    const { ride, skin } = built
    const shot = view === 'overview' ? sphereOverview(grid.radius) : sphereRide(grid.radius, ride)
    stage.look(shot.from, shot.at, shot.up)
    const reduced = window.matchMedia(REDUCED)
    // Metres the sphere has been pushed and has yet to roll, and the metres a second it rolls on by after a drag.
    let owed = { ahead: 0, left: 0 }
    let coast = { ahead: 0, left: 0 }
    let held: { id: number; x: number; y: number; at: number; vx: number; vy: number } | null = null
    let [frame, last] = [0, 0]
    const show = () => {
      sphere.current?.turn(turn.current)
      stage.render()
      layer.dataset.turn = turn.current.map(n => (Math.round(n * 1e4) / 1e4 + 0).toFixed(4)).join(' ')
    }
    // The sphere glides through what it is owed, and the loop stops once it has rolled it all.
    const step = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60
      const speed = Math.hypot(coast.ahead, coast.left)
      if (speed > 0) {
        owed = { ahead: owed.ahead + coast.ahead * dt, left: owed.left + coast.left * dt }
        const slowed = Math.exp((-Math.log(3) * dt) / COAST)
        const slower = speed * slowed > SLOW ? slowed : 0
        coast = { ahead: coast.ahead * slower, left: coast.left * slower }
      }
      const far = Math.hypot(owed.ahead, owed.left)
      const rest = glideTo(far, 0, dt, ride.glide, reduced.matches)
      const part = far > 0 ? 1 - rest / far : 0
      turn.current = sphereRoll(grid.radius, turn.current, shot.stand, owed.ahead * part, owed.left * part)
      owed = { ahead: owed.ahead * (1 - part), left: owed.left * (1 - part) }
      show()
      ;[frame, last] = rest === 0 && !coast.ahead && !coast.left ? [0, 0] : [requestAnimationFrame(step), now]
      if (!frame) delete layer.dataset.rolling
    }
    const push = (ahead: number, left: number) => {
      owed = { ahead: owed.ahead + ahead, left: owed.left + left }
      if (!frame) frame = requestAnimationFrame(step)
      layer.dataset.rolling = ''
    }
    const still = () => (coast = { ahead: 0, left: 0 })
    const wheel = (e: WheelEvent) => {
      // A pinch is the browser's zoom, not a push.
      if (e.ctrlKey) return
      e.preventDefault()
      still()
      const pixels = e.deltaMode === 1 ? LINE : e.deltaMode === 2 ? layer.clientHeight : 1
      push((e.deltaY * pixels) / ride.scroll, (e.deltaX * pixels) / ride.scroll)
    }
    const down = (e: PointerEvent) => {
      if (held || (e.pointerType === 'mouse' && e.button !== 0)) return
      layer.setPointerCapture(e.pointerId)
      still()
      held = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, vx: 0, vy: 0 }
    }
    const move = (e: PointerEvent) => {
      if (held?.id !== e.pointerId) return
      const [dx, dy, dt] = [e.clientX - held.x, e.clientY - held.y, Math.max(1, e.timeStamp - held.at) / 1000]
      held = { id: held.id, x: e.clientX, y: e.clientY, at: e.timeStamp, vx: (held.vx + dx / dt) / 2, vy: (held.vy + dy / dt) / 2 }
      push(-dy / ride.scroll, -dx / ride.scroll)
    }
    const up = (e: PointerEvent) => {
      if (held?.id !== e.pointerId) return
      if (e.type === 'pointerup' && e.timeStamp - held.at < STOPPED && !reduced.matches) {
        coast = { ahead: -held.vy / ride.scroll, left: -held.vx / ride.scroll }
        push(0, 0)
      }
      held = null
    }
    const key = (e: KeyboardEvent) => {
      const way = ARROWS[e.key]
      if (!way || e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      still()
      push(way[0] * skin.length, way[1] * skin.length)
    }
    show()
    layer.addEventListener('wheel', wheel, { passive: false })
    layer.addEventListener('pointerdown', down)
    layer.addEventListener('pointermove', move)
    layer.addEventListener('pointerup', up)
    layer.addEventListener('pointercancel', up)
    layer.addEventListener('keydown', key)
    return () => {
      cancelAnimationFrame(frame)
      delete layer.dataset.rolling
      layer.removeEventListener('wheel', wheel)
      layer.removeEventListener('pointerdown', down)
      layer.removeEventListener('pointermove', move)
      layer.removeEventListener('pointerup', up)
      layer.removeEventListener('pointercancel', up)
      layer.removeEventListener('keydown', key)
    }
  }, [stage, built, view, flat])

  const grid = built.grid
  const label = grid
    ? `${grid.tiles + 2} tiles on a sphere ${metres(2 * grid.radius)} m across: ${grid.rings.length} rings of tiles round its axis, ${built.length / built.skin.length} round its equator, and a round tile at each pole${flat ? ', laid flat' : ''}${gap ? `, ${metres(gap)} m apart` : ''}`
    : 'Nothing is drawn: the card has problems.'
  const message = failed ? [NO_3D] : built.problems

  return (
    <div className="absolute inset-0" style={{ background: colourOf('world-ground') }}>
      <div ref={host} role="img" aria-label={label} hidden={message.length > 0} data-view={view} className="absolute inset-0" />
      {grid && message.length === 0 && (
        <div ref={turner} role="region" aria-label="Turn the sphere" tabIndex={0}
          className="absolute inset-0 touch-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset focus-visible:outline-none" />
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
