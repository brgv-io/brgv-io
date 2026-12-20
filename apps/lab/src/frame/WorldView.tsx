/* The world page's drawing: the draft's record, drawn by `@brgv/world/draw`, the code every world is drawn with, on a
   stage loom opens once. A change of settings, stage or picked slot is drawn on the same stage. With an element
   shown, that element is seen at its stage: by itself at an early stage, in the whole of Terrain at its last. How it
   is looked at is the frame's, never the record's, and moves as in 3D tools (the stage's `control`): held and dragged it
   turns round the middle and lifts or lowers, never under the land; the wheel or a pinch goes nearer or further; a
   right drag or a two-finger drag slides it over the land; the arrow keys turn it; Home or a double click goes back. */
import { useEffect, useRef, useState } from 'react'
import { openStage, type Room, type Stage, type View, type ViewControls } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import type { Shown, WorldRecord } from '@brgv/world'
import { WORLD_AWAY, WORLD_CLEAR, WORLD_TILT, WORLD_VIEW, drawWorld, viewAbove, viewAcross, type DrawnWorld } from '@brgv/world/draw'
import { LIBRARY } from '../library/index.ts'

/** How far the camera sees past the furthest it may stand, in reaches of the land, and its nearest as a share of that:
 * as the world's own drawing sets them. */
const SEES = { reaches: 2, near: 1 / 40000 } as const

/** How far short of straight down the camera stands when a world is seen from above, in radians: straight down, the
 * camera could not tell which way it faces. */
const ALMOST_ABOVE = 1e-3

/** Where a world is first seen from, and what its camera may do: as near and as far as the world's own limits, never
 * under the land, and what it looks at stays over the land. What is seen from above, as a map is, starts from straight
 * above with +y up, and may still be turned and tilted. */
function framing(world: DrawnWorld): { view: View; room: Room } {
  const { land, reach, high, seen } = world
  const above = viewAbove(reach)
  const view = seen === 'above' ? { from: { x: 0, y: -above.from.z * Math.tan(ALMOST_ABOVE), z: above.from.z }, at: above.at } : viewAcross(land, reach, high, WORLD_VIEW)
  return {
    view,
    room: {
      nearest: WORLD_AWAY.least * reach,
      furthest: Math.max(WORLD_AWAY.most * reach, above.from.z),
      lowest: WORLD_TILT.least,
      highest: seen === 'above' ? Math.PI / 2 - ALMOST_ABOVE : WORLD_TILT.most,
      slide: { min: { x: -reach, y: -reach, z: 0 }, max: { x: reach, y: reach, z: Math.max(high, 0) } },
      ground: (x, y) => land.height(x, y) + WORLD_CLEAR,
    },
  }
}

export interface WorldViewProps {
  readonly record: WorldRecord
  /** One element at one of its stages, in place of the whole world. */
  readonly shown?: Shown
  /** The slot picked in the stage shown. The viewer's, never the record's. */
  readonly picked?: string
  /** What is drawn, for those who can't see it. */
  readonly label: string
  /** Told how many triangles are drawn, each time a drawing is done. */
  readonly onTriangles?: (triangles: number) => void
}

export function WorldView({ record, shown, picked, label, onTriangles }: WorldViewProps) {
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const [problems, setProblems] = useState<readonly string[]>([])
  const controls = useRef<ViewControls | null>(null)
  const world = useRef<DrawnWorld | null>(null)
  const drawing = useRef<Promise<unknown>>(Promise.resolve())
  const told = useRef(onTriangles)
  told.current = onTriangles
  /** Whether the stage is still open: a drawing asked for before it closed must not draw on it after. */
  const open = useRef(false)

  useEffect(() => {
    const box = host.current
    if (!box) return
    const canvas = document.createElement('canvas')
    canvas.className = 'block size-full'
    box.append(canvas)
    let unmounted = false
    open.current = true
    let opened: Stage | null = null
    openStage(canvas, { background: colourOf('world-ground'), controls: true })
      .then(s => {
        if (unmounted) return s.close()
        opened = s
        box.dataset.backend = s.backend
        // Placed for real once the world is drawn, when its size is known.
        const at = { x: 0, y: 0, z: 0 }
        controls.current = s.control(box, { from: { x: 1, y: 1, z: 1 }, at }, { nearest: 0.1, furthest: 10, lowest: WORLD_TILT.least, highest: WORLD_TILT.most, slide: { min: at, max: at } })
        setStage(s)
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!unmounted) setFailed(true)
      })
    return () => {
      unmounted = true
      open.current = false
      controls.current?.dispose()
      controls.current = null
      world.current?.dispose()
      world.current = null
      opened?.close()
      canvas.remove()
    }
  }, [])

  const asked = JSON.stringify({ record, shown, picked })
  useEffect(() => {
    if (!stage) return
    const { record, shown, picked } = JSON.parse(asked) as { record: WorldRecord; shown?: Shown; picked?: string }
    const how = { ...(shown ? { shown } : {}), ...(picked !== undefined ? { picked } : {}) }
    // One drawing at a time: the first opens the world, every change after it goes to the world that is there.
    drawing.current = drawing.current
      .then(async () => {
        if (!open.current) return
        // Drawing places the world's own camera; the viewer's is put back after, kept as it was.
        const was = world.current ? controls.current?.now : undefined
        const wasSeen = world.current?.seen
        if (!world.current) {
          const drew = await drawWorld(stage, record, LIBRARY, { colourOf, ...how })
          if (!drew.ok) return setProblems(drew.problems)
          if (!open.current) return drew.world.dispose()
          world.current = drew.world
        } else {
          const checked = await world.current.update(record, how)
          if (!checked.ok) return setProblems(checked.problems)
        }
        const { view, room } = framing(world.current)
        // Seen another way, such as a stage drawn from above after one across, it starts again from where that is seen.
        if (was && wasSeen === world.current.seen) controls.current?.refit(view, room, was)
        else controls.current?.home(view, room)
        stage.camera.far = Math.max(stage.camera.far, room.furthest + SEES.reaches * world.current.reach)
        stage.camera.near = Math.max(0.1, stage.camera.far * SEES.near)
        stage.camera.updateProjectionMatrix()
        stage.render()
        setProblems([])
        if (host.current) Object.assign(host.current.dataset, { triangles: String(world.current.triangles), seen: world.current.seen })
        told.current?.(world.current.triangles)
      })
      .catch((error: unknown) => {
        console.error(error)
        setProblems(['This world could not be drawn: the drawing failed. The console says why.'])
      })
  }, [stage, asked])

  return (
    <div className="absolute inset-0 bg-world-ground">
      <div
        ref={host}
        role="img"
        aria-label={`${label}. Drag or use the arrow keys to see it from any side, scroll or pinch to go nearer, right-drag or two fingers to slide over it; Home or a double click goes back.`}
        hidden={failed}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-none outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing"
      />
      {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">3D can’t run here, so this world can’t be drawn.</p>}
      {problems.length > 0 && <p role="alert" className="absolute inset-x-0 bottom-12 p-4 text-center type-body text-foreground">{problems.join(' ')}</p>}
    </div>
  )
}
