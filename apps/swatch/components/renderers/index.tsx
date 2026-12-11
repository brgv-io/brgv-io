'use client'
import { useMemo, type ComponentType } from 'react'
import type { Kind } from '@brgv/item'
import { AgentView, CastView } from './AgentView'
import { buildTerrain, CAMERAS, TERRAINS, type Terrain } from '@brgv/cards'
import { CameraView } from './CameraView'
import { CardView } from './CardView'
import { ColourView } from './ColourView'
import { CommandView } from './CommandView'
import { ComponentPlayground, ComponentView } from './ComponentView'
import { DeclarationView } from './DeclarationView'
import { ElementView } from './ElementView'
import { LabView } from './LabView'
import { LoadingView } from './LoadingView'
import { LogoView } from './LogoView'
import { LookView } from './LookView'
import { MotionView } from './MotionView'
import { OpeningView } from './OpeningView'
import { RideView } from './RideView'
import { RingView } from './RingView'
import { RuleView } from './RuleView'
import { SandView } from './SandView'
import { SphereView } from './SphereView'
import { TerrainView } from './TerrainView'
import { TypeView } from './TypeView'
import { WorldElementView } from './WorldElementView'

/** A layout card is drawn by its own kind's view: a sphere as a platform that turns, a ring as the path it is, a terrain step by step, any other
 * card as a path. */
function LayoutView({ data }: { data: unknown }) {
  const kind = (data as { kind?: string }).kind
  if (kind === 'sphere') return <SphereView data={data} />
  if (kind === 'ring') return <RingView data={data} />
  if (kind === 'camera') return <CameraView data={data} />
  if (kind === 'opening') return <OpeningView data={data} />
  if (kind === 'terrain' && ['shots', 'ride'].includes((data as Terrain).step)) return <TerrainRide terrain={data as Terrain} />
  if (kind === 'terrain') return <TerrainView data={data} />
  return <CardView data={data} />
}

/** A piece of the world is drawn by its own view: an element of the world's library at the stage its stepper shows,
 * the sand as the ground it is, any other element as an object to turn. */
function PieceView({ data }: { data: unknown }) {
  const piece = data as { dunes?: unknown; element?: unknown; stage?: unknown; settings?: unknown }
  if (piece.element && piece.stage && piece.settings) return <WorldElementView data={data} />
  return piece.dunes ? <SandView data={data} /> : <ElementView data={data} />
}

/** A terrain's last two steps, seen through a camera. Shots: the frame rides to the station whose shot is being set
 * and rests there. Ride: it goes from shot to shot, on the rail of the camera the terrain is saved with. */
function TerrainRide({ terrain }: { terrain: Terrain }) {
  const { step, station, camera, shots, ...shape } = terrain
  const made = JSON.stringify(shape)
  const built = useMemo(() => buildTerrain({ ...TERRAINS.blob, ...(JSON.parse(made) as typeof shape) }), [made])
  const framed = JSON.stringify(shots)
  const list = useMemo(() => Object.values(JSON.parse(framed) as Terrain['shots']), [framed])
  return <RideView key={made} built={built} made={made} camera={CAMERAS[camera]} shots={list} rest={step === 'shots' ? Number(station) - 1 : undefined} />
}

/** Which renderer draws each kind of item: one for every kind in the item contract's `KINDS`, and no other, which the
 * type holds. Each one fills the canvas area. A renderer that changes what it draws by itself
 * hands the new data to `set`, so the controls show it too. */
export const RENDERERS: Record<Kind, ComponentType<{ data: unknown; set?: (data: unknown) => void }>> = {
  colour: ColourView,
  type: TypeView,
  motion: MotionView,
  file: LogoView,
  element: PieceView,
  component: ComponentView,
  card: LayoutView,
  rule: RuleView,
  look: LookView,
  lab: LabView,
  loading: LoadingView,
  agent: AgentView,
  cast: CastView,
  declaration: DeclarationView,
  command: CommandView,
}

/** Which renderer draws one part of an item live, for each kind that has a playground. */
export const PLAYGROUNDS: Partial<Record<Kind, ComponentType<{ data: unknown; props: Record<string, unknown> }>>> = {
  component: ComponentPlayground,
}
