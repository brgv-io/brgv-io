/* The lab's one page for now: today's home terrain and its sand, drawn as apps/web draws them, with the camera riding
   the path so the frame rate means something. It is the day-one check that the control center's WebKit draws brgv's
   3D world smoothly (W-034); the lab's real screens are built on this skeleton later. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { TERRAINS, buildTerrain } from '@brgv/cards'
import { LIGHT, RIDE, light, makeSand, makeTiles, openStage, rideAt, rideLength, SAND_CLEAR, sandBedded, sandUnder, undersideOf, type Stage } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import { Alert, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { useSandField } from './field.ts'
import { WARM, frameMeter, lineOf, type Reading } from './frames.ts'
import { Readout } from './Readout.tsx'

/** How fast the camera rides the path, in metres a second: a frame setting, not the terrain's. */
const SPEED = 10
/** How often the readout is redrawn, in ms: often enough to read, rarely enough to cost the frame nothing. */
const SHOWN_EVERY = 250
/** How often the control center is told the frame rate, in ms. */
const TOLD_EVERY = 10_000

export function Dunes() {
  const built = useMemo(() => buildTerrain(TERRAINS.home), [])
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const meter = useMemo(frameMeter, [])
  /** Whether the frame holds everything it will, the tiles and the sand, and has drawn them for `WARM` ms: only then is
   * the frame rate measured, so making the sand's shaders, once, is not counted as a slow frame. */
  const whole = useRef(false)
  const [reading, setReading] = useState<Reading | null>(null)

  useEffect(() => {
    const box = host.current
    if (!box) return
    const canvas = document.createElement('canvas')
    canvas.className = 'block size-full'
    box.append(canvas)
    let unmounted = false
    let opened: Stage | null = null
    openStage(canvas, { background: colourOf('world-ground') })
      .then(s => {
        if (unmounted) return s.close()
        opened = s
        setStage(s)
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!unmounted) setFailed(error instanceof Error ? error.message : String(error))
      })
    return () => {
      unmounted = true
      opened?.close()
      canvas.remove()
    }
  }, [])

  // The tiles, and the camera riding them at `SPEED` for as long as the page is open.
  useEffect(() => {
    if (!stage) return
    const { surface } = built
    const tiles = makeTiles(stage, surface, { width: built.width, thickness: built.thickness, skin: built.skin, ground: 'world-ground' }, colourOf)
    stage.scene.add(tiles.object)
    const removeLight = light(stage, 1, LIGHT.bounce)
    tiles.play('none')
    tiles.watch(null)
    const lap = rideLength(surface)
    let [s, frame, last] = [0, 0, 0]
    const step = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      s = (s + dt * SPEED) % lap
      tiles.ride(s)
      const shot = rideAt(surface, s, RIDE)
      stage.look(shot.from, shot.at, shot.up)
      if (whole.current) meter.tick(now)
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    // A hidden page draws nothing; measuring starts again when it is seen, so the pause is not counted as a frame.
    const seen = () => {
      last = 0
      if (document.visibilityState === 'visible') meter.reset()
    }
    document.addEventListener('visibilitychange', seen)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', seen)
      removeLight()
      tiles.dispose()
    }
  }, [stage, built, meter])

  // The sand under the tiles, once a worker has made its field: as apps/web lays it.
  const field = useSandField(built.path, built.surface, built.sand.range, setFailed)
  useEffect(() => {
    if (!stage || !field) return
    const { sand, surface, width, thickness } = built
    const clear = sandUnder(sand, undersideOf(surface, width, thickness), { x: 0, y: 0 }, field.field) + SAND_CLEAR
    const drawn = makeSand(stage, sand, colourOf, field.field)
    drawn.object.position.z = Math.min(sandBedded(sand, field.low, thickness), clear)
    stage.scene.add(drawn.object)
    const warmed = setTimeout(() => {
      meter.reset()
      whole.current = true
    }, WARM)
    return () => {
      clearTimeout(warmed)
      whole.current = false
      drawn.dispose()
    }
  }, [stage, built, field, meter])

  useEffect(() => {
    const shown = setInterval(() => setReading(meter.read()), SHOWN_EVERY)
    return () => clearInterval(shown)
  }, [meter])

  // Inside the control center, its terminal (or the system log, on the iPhone) is told the frame rate too.
  useEffect(() => {
    if (!isTauri() || !stage) return
    const told = setInterval(() => {
      const now = meter.read()
      if (now && whole.current && document.visibilityState === 'visible') invoke('frames', { line: lineOf(now, stage.backend) }).catch(console.error)
    }, TOLD_EVERY)
    return () => clearInterval(told)
  }, [meter, stage])

  return (
    <main className="relative size-full overflow-hidden bg-world-ground">
      <div ref={host} className="absolute inset-0" role="img" aria-label="The home terrain's tiles on their dunes in the dark, the camera riding along them" />
      {failed
        ? (
          <Alert variant="destructive" className="readout absolute bottom-3 left-3 w-fit max-w-sm">
            <AlertTitle>The 3D world could not be drawn</AlertTitle>
            <AlertDescription>{failed}</AlertDescription>
          </Alert>
        )
        : <Readout reading={reading} backend={stage?.backend ?? null} />}
    </main>
  )
}
