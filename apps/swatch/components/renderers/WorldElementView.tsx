'use client'
import { useEffect, useRef, useState } from 'react'
import { openStage, type Stage } from '@brgv/loom'
import { LIBRARY } from '@brgv/motifs'
import { colourOf } from '@brgv/thread'
import { LAYERS, check, emptyRecord, isPruned, placed, type ElementData, type ElementVersion, type Layer } from '@brgv/world'
import { WORLD_AWAY, WORLD_TILT, WORLD_VIEW, drawWorld, type DrawnWorld, type WorldAngle } from '@brgv/world/draw'

const NO_3D = '3D can’t run in this browser.'
/** Radians turned per pixel dragged, and per arrow key press; how much nearer or further one wheel step goes. */
const DRAG = 0.004
const KEY_STEP = Math.PI / 48
const ZOOM = 0.0015

const LATEST = new Map(LIBRARY.filter((each): each is ElementVersion => !isPruned(each)).map(each => [each.id, each]))
const order = (version: ElementVersion) => Math.min(...version.gives.map(layer => Object.keys(LAYERS).indexOf(layer as Layer)))

/** The world an element's page draws. At an early stage, the element by itself. At its last stage, the element in a
 * Terrain with the latest version of every other element at its defaults, in Terrain's order; if that world would
 * not pass the check, the element alone. */
function recordOf(data: ElementData): unknown {
  const version = LIBRARY.find(each => each.id === data.element && each.version === data.version) as ElementVersion
  const self = { element: data.element, version: data.version, settings: data.settings }
  const alone = { ...emptyRecord('swatch'), terrain: [self] }
  const last = version.stages.at(-1)!.value
  if (data.stage !== last) return alone
  const others = [...LATEST.values()].filter(each => each.id !== data.element)
  const all = [...others.map(each => ({ version: each, placed: placed(each) })), { version, placed: self }].sort((a, b) => order(a.version) - order(b.version))
  const world = { ...emptyRecord('swatch'), terrain: all.map(each => each.placed) }
  return check(world, LIBRARY).ok ? world : alone
}

/** One element of the world's library, at the stage its stepper shows, filling the canvas area. The stage opens once,
 * and a change of settings, stage or picked slot is drawn on it by `@brgv/world/draw`, the code every world is drawn
 * with. An early stage is seen by itself, from where its drawing asks (blobs from above); the last stage is the
 * element in a world with the library's other elements. Dragging turns the camera round the middle and lifts or
 * lowers it, the wheel goes nearer or further, the arrow keys turn it, and Home or a double click goes back. From
 * above, dragging turns it to be seen across the land. `?3d=off` forces the no-3D message. */
export function WorldElementView({ data }: { data: unknown }) {
  const element = data as ElementData
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const [problems, setProblems] = useState<readonly string[]>([])
  const angle = useRef<WorldAngle>(WORLD_VIEW)
  const drag = useRef<{ x: number; y: number; from: WorldAngle } | null>(null)
  const world = useRef<DrawnWorld | null>(null)
  const drawing = useRef<Promise<unknown>>(Promise.resolve())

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
      world.current?.dispose()
      world.current = null
      opened?.close()
      canvas.remove()
      delete box.dataset.backend
    }
  }, [])

  const made = JSON.stringify(element)
  useEffect(() => {
    const box = host.current
    if (!stage || !box) return
    const data = JSON.parse(made) as ElementData
    const record = recordOf(data)
    const version = LIBRARY.find(each => each.id === data.element && each.version === data.version) as ElementVersion
    const at = (record as { terrain: { element: string }[] }).terrain.findIndex(each => each.element === data.element)
    const how = { shown: { at, stage: data.stage }, ...(data.picked?.[data.stage] ? { picked: data.picked[data.stage]! } : {}) }
    const last = data.stage === version.stages.at(-1)!.value
    // One drawing at a time: the first opens the world, every change after it goes to the world that is there.
    drawing.current = drawing.current.then(async () => {
      if (!world.current) {
        const drew = await drawWorld(stage, record, LIBRARY, { colourOf, ...(last ? {} : how) })
        if (!drew.ok) return setProblems(drew.problems)
        world.current = drew.world
      } else {
        const checked = await world.current.update(record, last ? {} : how)
        if (!checked.ok) return setProblems(checked.problems)
      }
      setProblems([])
      const drawn = world.current
      Object.assign(box.dataset, { triangles: String(drawn.triangles), buildMs: drawn.buildMs.toFixed(1), seen: drawn.seen })
    })
  }, [stage, made])

  const turnTo = (next: WorldAngle) => {
    angle.current = {
      turn: next.turn,
      tilt: Math.max(WORLD_TILT.least, Math.min(WORLD_TILT.most, next.tilt)),
      away: Math.max(WORLD_AWAY.least, Math.min(WORLD_AWAY.most, next.away)),
    }
    world.current?.look(angle.current)
    if (host.current && world.current) host.current.dataset.seen = world.current.seen
  }
  const keys: Record<string, (a: WorldAngle) => WorldAngle> = {
    ArrowLeft: a => ({ ...a, turn: a.turn - KEY_STEP }),
    ArrowRight: a => ({ ...a, turn: a.turn + KEY_STEP }),
    ArrowUp: a => ({ ...a, tilt: a.tilt + KEY_STEP }),
    ArrowDown: a => ({ ...a, tilt: a.tilt - KEY_STEP }),
    Home: () => WORLD_VIEW,
  }

  return (
    <div className="absolute inset-0" style={{ background: colourOf('world-ground') }}>
      <div
        ref={host}
        role="img"
        aria-label={`${element.element} v${element.version}, at its ${element.stage} stage. Drag or use the arrow keys to see it from any side, and the wheel to go nearer; Home goes back.`}
        hidden={failed}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-none outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing"
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, from: angle.current }
        }}
        onPointerMove={e => {
          const d = drag.current
          if (d) turnTo({ ...d.from, turn: d.from.turn - (e.clientX - d.x) * DRAG, tilt: d.from.tilt + (e.clientY - d.y) * DRAG })
        }}
        onPointerUp={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
        onWheel={e => turnTo({ ...angle.current, away: angle.current.away * Math.exp(e.deltaY * ZOOM) })}
        onDoubleClick={() => turnTo(WORLD_VIEW)}
        onKeyDown={e => {
          const move = keys[e.key]
          if (!move) return
          e.preventDefault()
          turnTo(move(angle.current))
        }}
      />
      {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">{NO_3D}</p>}
      {problems.length > 0 && <p role="alert" className="absolute inset-x-0 bottom-0 p-4 text-center type-body text-foreground">{problems.join(' ')}</p>}
    </div>
  )
}
