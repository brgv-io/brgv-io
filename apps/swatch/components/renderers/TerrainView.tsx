'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { buildTerrain, type Terrain } from '@brgv/cards'
import { LIGHT, light, makeSand, makeTiles, openStage, ribbon, SAND_CLEAR, sandBedded, sandUnder, undersideOf, type DrawnSand, type Stage, type Xyz } from '@brgv/loom'
import { useSandField } from '@/lib/field'
import { colourOf } from '@brgv/thread'

const NO_3D = '3D can’t run in this browser.'
/** Radians turned per pixel dragged, and per arrow key press. */
const DRAG = 0.004
const KEY_STEP = Math.PI / 48
/** From where the path and the land are first seen: turned round the middle, and this far above level. */
type Angle = { readonly turn: number; readonly tilt: number }
const FIRST: Angle = { turn: -2.2, tilt: 0.5 }
const TILT = { least: 0.06, most: 1.45 } as const
/** How far from the middle the camera stands, in reaches of the path. */
const AWAY = 2.7
/** The crest's line in the path step: how wide and thick it is drawn, in metres. */
const LINE = { width: 1.6, thickness: 0.3 } as const

/** A terrain, shown a step at a time. The outline is drawn flat, from above: the blob's line, a tick where each tile
 * starts, and in red where it bends tighter than the world allows. The path is the same line in space, rising and
 * falling, with its shadow on the level and a post at each tile's start to read its height by. The land is tiles laid
 * along the path, leaning into its bends, on dunes whose first crest runs under it. In space, dragging turns the camera
 * round the middle and lifts or lowers it; with the view focused the arrow keys do the same, and Home or a double click
 * goes back. `?3d=off` forces the no-3D message. */
export function TerrainView({ data }: { data: unknown }) {
  const terrain = data as Terrain
  const { step, ...shape } = terrain
  const key = JSON.stringify(shape)
  const built = useMemo(() => buildTerrain({ ...(JSON.parse(key) as Omit<Terrain, 'step'>), step: 'outline' }), [key])
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const angle = useRef<Angle>(FIRST)
  const drag = useRef<{ x: number; y: number; from: Angle } | null>(null)
  const flat = step === 'outline'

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

  const rise = terrain.crest.rise
  const look = (s: Stage, a: Angle) => {
    const away = built.reach * AWAY
    const at = { x: 0, y: 0, z: rise / 2 }
    s.look({ x: away * Math.cos(a.tilt) * Math.cos(a.turn), y: away * Math.cos(a.tilt) * Math.sin(a.turn), z: at.z + away * Math.sin(a.tilt) }, at)
  }

  useEffect(() => {
    const box = host.current
    if (!stage || !box || flat) return
    const THREE = stage.three
    const cleanups: (() => void)[] = []
    if (step === 'path') {
      // The crest's line, lit by nothing: the one colour of state.
      const strip = ribbon(built.path, LINE)
      const material = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(colourOf('blue')) })
      const group = new THREE.Group()
      for (const mesh of [strip.faces, strip.sides]) {
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3))
        geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1))
        group.add(new THREE.Mesh(geometry, material))
        cleanups.push(() => geometry.dispose())
      }
      // Its shadow on the level, and a post from the shadow up to the line where each tile starts.
      const quiet = new THREE.LineBasicNodeMaterial({ color: new THREE.Color(colourOf('line')) })
      const lineOf = (points: readonly Xyz[], Kind: typeof THREE.Line | typeof THREE.LineSegments) => {
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points.flatMap(p => [p.x, p.y, p.z])), 3))
        cleanups.push(() => geometry.dispose())
        return new Kind(geometry, quiet)
      }
      const starts = Array.from({ length: Math.round(built.path.length / built.skin.length) }, (_, i) => built.path.frameAt(i * built.skin.length).at)
      group.add(lineOf([...built.plan, built.plan[0]!].map(p => ({ ...p, z: 0 })), THREE.Line), lineOf(starts.flatMap(p => [{ ...p, z: 0 }, p]), THREE.LineSegments))
      stage.scene.add(group)
      cleanups.push(() => { group.removeFromParent(); material.dispose(); quiet.dispose() })
    } else {
      const tiles = makeTiles(stage, built.surface, { width: built.width, thickness: built.thickness, skin: built.skin, ground: 'world-ground' }, colourOf)
      tiles.play('none')
      tiles.watch(null)
      stage.scene.add(tiles.object)
      cleanups.push(light(stage, 1, LIGHT.bounce), () => tiles.dispose())
    }
    box.dataset.step = step
    look(stage, angle.current)
    return () => {
      for (const clean of cleanups) clean()
      delete box.dataset.step
    }
    // `look` reads only what `built` and `rise` hold.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, built, step, flat, rise])

  // The sand's field is the slow part of a terrain, so a worker makes it and the page never waits: the tiles change at
  // once and the sand follows. A field is kept for as long as the path and the sand's range stay the same.
  const wanted = step === 'land'
  const range = built.sand.range
  // What a field is made from: the path's shape, how the tiles lean, and how far the sand reaches.
  const fresh = useSandField(wanted, JSON.stringify([terrain.around, terrain.blob, terrain.crest, terrain.tiles.bank, range]), built.path, built.surface, range)

  // The sand, under the tiles: made again when its field or its dunes change. While a new field is on its way the
  // sand before it stays.
  const [sandOf, surface, width, thickness] = [built.sand, built.surface, built.width, built.thickness]
  const waiting = wanted && !fresh
  const drawn = useRef<DrawnSand | null>(null)
  useEffect(() => {
    const box = host.current
    if (!stage || !box || !wanted || !fresh) return
    // A change of numbers goes to the sand that is there; only another kind of sand is made again.
    if (!drawn.current?.update(sandOf, fresh.field)) {
      drawn.current?.dispose()
      drawn.current = makeSand(stage, sandOf, colourOf, fresh.field)
      stage.scene.add(drawn.current.object)
    }
    // The tiles rest in the sand's bed; and wherever the bed would not be enough, the sand is still under them.
    const clear = sandUnder(sandOf, undersideOf(surface, width, thickness), { x: 0, y: 0 }, fresh.field) + SAND_CLEAR
    drawn.current.object.position.z = Math.min(sandBedded(sandOf, fresh.low, thickness), clear)
    box.dataset.sand = drawn.current.object.position.z.toFixed(2)
    stage.render()
  }, [stage, wanted, fresh, sandOf, surface, width, thickness])
  useEffect(() => {
    const box = host.current
    return () => {
      drawn.current?.dispose()
      drawn.current = null
      if (box) delete box.dataset.sand
    }
  }, [stage, wanted])

  const turnTo = (next: Angle) => {
    angle.current = { turn: next.turn, tilt: Math.max(TILT.least, Math.min(TILT.most, next.tilt)) }
    if (stage) look(stage, angle.current)
  }
  const keys: Record<string, (a: Angle) => Angle> = {
    ArrowLeft: a => ({ ...a, turn: a.turn - KEY_STEP }),
    ArrowRight: a => ({ ...a, turn: a.turn + KEY_STEP }),
    ArrowUp: a => ({ ...a, tilt: a.tilt + KEY_STEP }),
    ArrowDown: a => ({ ...a, tilt: a.tilt - KEY_STEP }),
    Home: () => FIRST,
  }

  const tiles = Math.round(built.path.length / built.skin.length)
  const says = `${tiles} tiles round, ${built.path.length} m; its tightest bend is ${built.tightest.toFixed(1)} m (${built.allowed} m at least)${rise > 0 ? `; it rises ${rise} m` : ''}`
  // The outline from above: y up the screen, the path's reach and a margin inside the box.
  const span = Math.ceil(built.reach * 2.3)
  const line = (points: readonly { x: number; y: number }[]) => points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(2)} ${(-p.y).toFixed(2)}`).join('')
  const stretch = (from: number, to: number) => {
    const n = Math.max(2, Math.ceil(to - from) + 1)
    return Array.from({ length: n }, (_, i) => built.path.frameAt(from + ((to - from) * i) / (n - 1)).at)
  }

  return (
    <div className="absolute inset-0" style={{ background: colourOf('world-ground') }}>
      <div
        ref={host}
        role="img"
        aria-label={`Terrain, the ${step}: ${says}. Drag or use the arrow keys to see it from any side; Home goes back.`}
        hidden={failed || flat}
        data-waiting={waiting || undefined}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-none outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing"
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, from: angle.current }
        }}
        onPointerMove={e => {
          const d = drag.current
          if (d) turnTo({ turn: d.from.turn - (e.clientX - d.x) * DRAG, tilt: d.from.tilt + (e.clientY - d.y) * DRAG })
        }}
        onPointerUp={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
        onDoubleClick={() => turnTo(FIRST)}
        onKeyDown={e => {
          const move = keys[e.key]
          if (!move) return
          e.preventDefault()
          turnTo(move(angle.current))
        }}
      />
      {flat && (
        <svg role="img" aria-label={`Terrain, the outline from above: ${says}.`} data-step="outline" viewBox={`${-span / 2} ${-span / 2} ${span} ${span}`} className="absolute inset-0 size-full p-6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={`${line(built.plan)}Z`} stroke={colourOf('blue')} strokeWidth={LINE.width} />
          {Array.from({ length: tiles }, (_, i) => {
            const f = built.path.frameAt(i * built.skin.length)
            const [a, b] = [-built.width / 2, built.width / 2].map(across => ({ x: f.at.x + f.left.x * across, y: f.at.y + f.left.y * across }))
            return <path key={i} d={line([a!, b!])} stroke={colourOf('line')} strokeWidth={0.5} />
          })}
          {built.tight.map(t => <path key={t.from} data-tight d={line(stretch(t.from, t.to))} stroke={colourOf('red')} strokeWidth={LINE.width * 1.5} />)}
        </svg>
      )}
      {!failed && <p className="pointer-events-none absolute inset-x-0 bottom-0 p-4 type-caption text-muted-foreground">{built.problems[0] ?? says}</p>}
      {failed && !flat && <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">{NO_3D}</p>}
    </div>
  )
}
