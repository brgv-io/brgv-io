'use client'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { CharacterLook } from '@brgv/agents/body'
import { lifeOf, type Life, type Seen } from '@brgv/agents/life'
import { loopOf, nestOf, type Doing } from '@brgv/agents/play'
import { GEOMETRY, type StageControls } from '@brgv/agents/react'
import { speak } from '@brgv/agents/speak'
import type { Temperament } from '@brgv/agents/temperament'
import { makeAgent3D } from '@brgv/agents/three'
import { utter, type Call, type Moment, type Voice } from '@brgv/agents/voice'
import { FIELD_OF_VIEW, MAX_TILT, light, makeElement, openStage, viewAt, type Angle, type Stage } from '@brgv/loom'
import { TILE, TILE_SIZE, TILE_THICKNESS } from '@brgv/motifs'
import { colourOf } from '@brgv/thread'

const NO_3D = '3D can’t run in this browser.'
/** Radians turned per pixel dragged, as an element's page turns. */
const DRAG = 0.008
/** Where it is first seen from: straight in front of it and a little above, so it meets your eye and its face reads as the mirror it is. */
const FRONT: Angle = { turn: -Math.PI / 2, tilt: 0.22 }
/** How much of a tile its head takes, of the share it takes of its nest: half, so it sits on the tile with room round
 * it. Provisional: to be judged once agents stand on the world's tiles. */
const ON_TILE = 0.5
/** After anything it says, it makes no small sound for this long, ms: the stage's. */
const QUIET = 1400

/**
 * The agent in 3D, resting on a tile of the world: one cell of the grid, as its nest is one cell of the SVG's field;
 * its Size (the head across, of the cell) scales it on the tile (`ON_TILE`). It lives by its temperament, and notices
 * the pointer over the canvas as the SVG's notices it over the page. Drag to see it from any side; a double click goes
 * back to the front. Its controls are the SVG stage's: say a line aloud, nodding, and turn its small
 * sounds on or off.
 */
export function Agent3DView({ look, temper, doing, voice, calls, controls, label }: {
  look: CharacterLook
  temper: Temperament
  doing: Doing
  voice?: Voice
  calls?: Partial<Record<Moment, Call>>
  controls?: Ref<StageControls>
  label: string
}) {
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const angle = useRef<Angle>(FRONT)
  const life = useRef<Life | null>(null)
  const clock = useRef(0)
  const audio = useRef<AudioContext | null>(null)
  const sounding = useRef(false)
  const busy = useRef(0)
  const said = useRef({ voice, calls })
  said.current = { voice, calls }

  const say: StageControls['say'] = (_, text, v, mood) => {
    const u = utter(text, v, mood)
    if (!life.current || !u.total) return 0
    const ctx = (audio.current ??= new AudioContext())
    void ctx.resume()
    speak(ctx, u, v)
    life.current.say(clock.current + 30, u, v.nod)
    busy.current = performance.now() + u.total + QUIET
    return u.total
  }
  useImperativeHandle(controls, () => ({
    say: (...args) => say(...args),
    sound: on => {
      sounding.current = on
      if (on) void (audio.current ??= new AudioContext()).resume()
    },
  }))
  useEffect(() => () => void audio.current?.close(), [])

  useEffect(() => {
    const box = host.current
    if (!box) return
    if (new URLSearchParams(window.location.search).get('3d') === 'off') return setFailed(true)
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
    }
  }, [])

  const lived = JSON.stringify([look, temper, doing])
  useEffect(() => {
    const box = host.current
    if (!stage || !box) return
    const THREE = stage.three
    const [l, tm, d] = JSON.parse(lived) as [CharacterLook, Temperament, Doing]
    const g = GEOMETRY
    const nest = nestOf(g, 0)
    life.current = d === 'itself' ? lifeOf(l, tm, g, 0, 1) : null
    const loop = life.current ? null : loopOf(l, d, g, 0)

    // The tile it rests on, and the agent on it: its head the same share of the tile as of its nest.
    const tile = makeElement(stage, TILE, colourOf)
    stage.scene.add(tile.object)
    const removeLight = light(stage)
    const radius = (Number(l.body.size) / 2) * TILE_SIZE * ON_TILE
    const agent = makeAgent3D(THREE, radius)
    agent.object.position.z = TILE_THICKNESS
    stage.scene.add(agent.object)

    // Framed as an element is: the tile and the agent standing on it, seen from wherever the drag has turned to.
    const framed = { ...TILE, size: { x: TILE_SIZE, y: TILE_SIZE, z: TILE_THICKNESS + 2 * radius } }
    const place = () => {
      const view = viewAt(framed, FIELD_OF_VIEW, angle.current)
      stage.look(view.from, view.at)
    }
    place()

    const canvas = stage.renderer.domElement
    let pointer: { x: number; y: number } | null = null
    let held: { id: number; x: number; y: number; from: Angle } | null = null
    const moved = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      pointer = { x: e.clientX - r.left, y: e.clientY - r.top }
      if (held?.id !== e.pointerId) return
      const tilt = held.from.tilt + (e.clientY - held.y) * DRAG
      angle.current = { turn: held.from.turn - (e.clientX - held.x) * DRAG, tilt: Math.max(-MAX_TILT, Math.min(MAX_TILT, tilt)) }
      place()
    }
    const down = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId)
      held = { id: e.pointerId, x: e.clientX, y: e.clientY, from: angle.current }
    }
    const up = () => void (held = null)
    const left = () => void (pointer = null)
    const home = () => {
      angle.current = FRONT
      place()
    }
    canvas.addEventListener('pointermove', moved)
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('pointerleave', left)
    canvas.addEventListener('dblclick', home)

    // Where the head is on screen, and how many px its radius is there, so the pointer can be told to its life in the
    // SVG's units.
    const [headAt, sideAt, right] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    let headPx = { x: 0, y: 0, r: 1 }
    let R = nest.r
    const started = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = (clock.current = now - started)
      const seen: Seen | null = pointer ? { x: nest.x + ((pointer.x - headPx.x) / headPx.r) * R, y: nest.y + ((pointer.y - headPx.y) / headPx.r) * R } : null
      const f = life.current ? life.current.step(t, seen) : loop!.at(t)
      R = f.frame.head?.r ?? R
      agent.paint(f.frame, f.m, nest, f.shift, f.hidden, "cut" in f ? f.cut : null)

      agent.object.children[0]!.getWorldPosition(headAt)
      right.setFromMatrixColumn(stage.camera.matrixWorld, 0)
      sideAt.copy(headAt).addScaledVector(right, radius)
      const [a, b] = [headAt.project(stage.camera), sideAt.project(stage.camera)]
      const [w, h] = [canvas.clientWidth, canvas.clientHeight]
      headPx = { x: ((a.x + 1) / 2) * w, y: ((1 - a.y) / 2) * h, r: Math.max(1, Math.hypot(b.x - a.x, (b.y - a.y) * (h / w)) * (w / 2)) }

      // What happened to it: with the sound on, it may make its small sound for it.
      if (life.current) {
        for (const moment of life.current.happened()) {
          const { voice: v, calls: c } = said.current
          const call = c?.[moment]
          if (sounding.current && v && call && now >= busy.current && Math.random() < call.odds) say(0, call.text, v, call.mood)
        }
      }
      stage.render()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      canvas.removeEventListener('pointermove', moved)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('pointerleave', left)
      canvas.removeEventListener('dblclick', home)
      agent.dispose()
      tile.dispose()
      removeLight()
      life.current = null
    }
  }, [stage, lived])

  return (
    <div className="absolute inset-0" style={{ background: colourOf('world-ground') }}>
      <div
        ref={host}
        role="img"
        aria-label={`${label} in 3D, resting on a tile. Drag to see it from any side; a double click goes back.`}
        hidden={failed}
        data-agent-3d
        className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
      />
      {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">{NO_3D}</p>}
    </div>
  )
}
