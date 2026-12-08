import type { Along, Shot as Seen, Xyz } from '@brgv/loom'
import { controlsFor, z, type Item } from '@brgv/item'

/** A shot of a station: where the camera stands to frame what is on the station's tile. It is said from the tile, on
 * the level, so the horizon is always level however the tiles lean: `turn` degrees round the tile from straight behind
 * it (the way the path comes), `away` metres off, `height` metres over the tile, looking at a point `aim` metres over
 * the tile. */
export interface Shot {
  /** + is round to the path's left, - to its right; 180 looks back down the path. */
  readonly turn: number
  readonly away: number
  readonly height: number
  readonly aim: number
}

/** The shot a station has until it is framed: from straight behind, as the ring's camera stood, a little higher. */
export const SHOT: Shot = { turn: 0, away: 28, height: 6, aim: 4 }

/** A camera for riding between stations. At a station it is the station's shot; between two it travels a rail of its
 * own from one shot to the next, not the path the tiles lie on, so no bend or lean of the path reaches the picture.
 * What a camera says is how that rail goes and how the ride on it feels. */
export interface Camera {
  readonly kind: 'camera'
  /** How many seconds the ride from one station to the next takes. */
  readonly travel: number
  /** How many metres the rail bows out, away from the middle of the land, half way between two shots. */
  readonly swing: number
  /** How many metres the rail rises half way between two shots, over the straight line from one to the next. */
  readonly lift: number
  /** How many seconds the camera takes to catch up with the rider. Its aim does not wait: it turns to the next
   * station first, then the camera follows along the rail and settles. */
  readonly lag: number
}

const DEGREE = Math.PI / 180
const mix = (a: Xyz, b: Xyz, t: number): Xyz => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t })

/** How many places between the camera and the tile a shot from behind looks at. */
const SIGHT_SAMPLES = 14

/** A shot placed: where the camera stands and what it looks at, for the station whose tile has its middle `s` metres
 * along a surface. A shot from behind is raised wherever the path humps between it and the tile, until it sees the
 * tile from as high over every place between as it would on the level; the further round it stands, the less so. */
export function shotAt(surface: Along, s: number, shot: Shot): Seen {
  const here = surface.frameAt(s)
  const long = Math.hypot(here.forward.x, here.forward.y) || 1
  const [fx, fy] = [here.forward.x / long, here.forward.y / long]
  const [cos, sin] = [Math.cos(shot.turn * DEGREE), Math.sin(shot.turn * DEGREE)]
  // Straight behind is against the path's heading; turned round the tile, + toward the path's left.
  const from = { x: here.at.x + (-fx * cos - fy * sin) * shot.away, y: here.at.y + (-fy * cos + fx * sin) * shot.away, z: here.at.z + shot.height }
  const behind = Math.max(0, cos) ** 2
  let least = from.z
  if (behind > 0) {
    for (let i = 0; i < SIGHT_SAMPLES; i++) {
      const t = (0.9 * i) / (SIGHT_SAMPLES - 1)
      least = Math.max(least, (surface.frameAt(s - shot.away * (1 - t)).at.z - t * here.at.z) / (1 - t) + shot.height)
    }
  }
  return { from: { ...from, z: from.z + (least - from.z) * behind }, at: { ...here.at, z: here.at.z + shot.aim }, up: { x: 0, y: 0, z: 1 } }
}

/** Where a ride's stations are along its path: the first one's tile middle, and how far one is from the next. */
export interface Stations {
  readonly first: number
  readonly apart: number
}

/** What a camera sees with its rider `s` metres along a surface (unwrapped, so a lap on is further), the camera
 * itself having caught up as far as `caught`. At a station it is that station's shot (`shots`, one a station, taken
 * round again when there are more stations). Between two, the camera stands on its rail: the straight line from one
 * shot's place to the next, bowed out from the middle of the land by `swing` and raised by `lift` half way, leaving
 * and arriving level with the shots. What it looks at goes straight from one station's aim to the next, with the
 * rider, so a camera that lags has already turned to where it is going. The horizon is always level. */
export function railShot(surface: Along, stations: Stations, shots: readonly Shot[], camera: Pick<Camera, 'swing' | 'lift'>, s: number, caught = s): Seen {
  const placed = (k: number) => shotAt(surface, stations.first + k * stations.apart, shots[((k % shots.length) + shots.length) % shots.length] ?? SHOT)
  const along = (at: number) => {
    const k = (at - stations.first) / stations.apart
    const i = Math.floor(k)
    return { a: placed(i), b: placed(i + 1), u: k - i }
  }
  const stands = along(caught)
  const line = mix(stands.a.from, stands.b.from, stands.u)
  // Zero at both shots, with no slope there, and one half way.
  const bow = Math.sin(Math.PI * stands.u) ** 2
  const middle = mix(stands.a.from, stands.b.from, 0.5)
  const far = Math.hypot(middle.x, middle.y) || 1
  const from = { x: line.x + (middle.x / far) * camera.swing * bow, y: line.y + (middle.y / far) * camera.swing * bow, z: line.z + camera.lift * bow }
  const looks = caught === s ? stands : along(s)
  return { from, at: mix(looks.a.at, looks.b.at, looks.u), up: { x: 0, y: 0, z: 1 } }
}

/** Within this many metres of the rider, and slower than this many metres a second, a camera has caught up. */
const CAUGHT = 0.005

/** How a camera catches up with its rider: `step` moves it on `seconds` toward a rider at `s` (unwrapped) and says
 * where it is; `settled` is whether it has caught up. It closes the distance as a spring that never overshoots, most
 * of the way in `lag` seconds. With no lag it is always where the rider is. */
export function follower(camera: Pick<Camera, 'lag'>, s: number) {
  let [at, speed, settled] = [s, 0, true]
  let lag = camera.lag
  return {
    /** How long it takes to catch up now, in seconds; it can be changed as it goes. */
    get lag() { return lag },
    set lag(seconds: number) { lag = seconds },
    get at() { return at },
    get settled() { return settled },
    /** Puts the camera where the rider is, at rest. */
    reset(to: number) { [at, speed, settled] = [to, 0, true] },
    step(to: number, seconds: number): number {
      if (lag <= 0) {
        [at, speed, settled] = [to, 0, true]
        return at
      }
      // A critically damped spring, moved on exactly: it is stable for any step.
      const w = 4 / lag
      const dt = Math.max(0, Math.min(seconds, 0.1))
      const [x, e] = [at - to, Math.exp(-w * dt)]
      const c = speed + w * x
      at = to + (x + c * dt) * e
      speed = (speed - w * c * dt) * e
      settled = Math.abs(at - to) < CAUGHT && Math.abs(speed) < CAUGHT
      if (settled) [at, speed] = [to, 0]
      return at
    },
  }
}

const camera = (values: Omit<Camera, 'kind'>): Camera => ({ kind: 'camera', ...values })

/** The saved cameras, by name. `home` is the one swatch's home rides its terrain with: an unhurried ride on a rail
 * that swings out and rises between stations. `direct` goes straight from shot to shot, to compare with. Every number
 * is provisional. */
export const CAMERAS = {
  home: camera({ travel: 2, swing: 16, lift: 12, lag: 0.5 }),
  direct: camera({ travel: 2.4, swing: 0, lift: 0, lag: 0 }),
} satisfies Record<string, Camera>

export type CameraName = keyof typeof CAMERAS
export const CAMERA_NAMES = Object.keys(CAMERAS) as [CameraName, ...CameraName[]]

const cameraControls = (data: Camera) => controlsFor(data, {
  travel: z.number().min(0.4).max(6).multipleOf(0.1).meta({ title: 'Travel (s)', description: 'How long the ride from one station to the next takes. It eases in and out.' }),
  swing: z.number().min(-40).max(40).multipleOf(1).meta({ title: 'Swing (m)', description: 'How far the camera’s rail bows out between two stations, away from the middle of the land. Below 0 it cuts inside.' }),
  lift: z.number().min(0).max(40).multipleOf(1).meta({ title: 'Lift (m)', description: 'How high the camera’s rail rises half way between two stations, over the straight line from one shot to the next.' }),
  lag: z.number().min(0).max(2).multipleOf(0.05).meta({ title: 'Lag (s)', description: 'How long the camera takes to catch up with the ride. Its aim does not wait, so it turns to the next station first and then follows.' }),
})

export const cameraItem = (id: string, name: string, says: string, data: Camera): Item<Camera> =>
  ({ id: `camera/${id}`, name, kind: 'card', group: 'Cameras', says, data, controls: cameraControls(data) })

export const cameraItems = [
  cameraItem('home', 'Home camera', 'The camera swatch’s home rides its terrain with. At a station it is that station’s shot; between two it travels a rail of its own, swinging out and rising, with the horizon level.', CAMERAS.home),
  cameraItem('direct', 'Direct camera', 'A camera that goes straight from one station’s shot to the next, with no swing, lift or lag. Here to compare with.', CAMERAS.direct),
]
