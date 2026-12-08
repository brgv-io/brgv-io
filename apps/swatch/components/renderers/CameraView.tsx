'use client'
import { useMemo, useState } from 'react'
import { TERRAINS, buildTerrain, type Camera } from '@brgv/cards'
import { ToggleGroup, ToggleGroupItem } from '@brgv/thread/ui/toggle-group'
import { RideView } from './RideView'

type TerrainName = keyof typeof TERRAINS
const NAMES = Object.keys(TERRAINS) as TerrainName[]

/** A camera, seen at work: a saved terrain ridden through it from one station's shot to the next, as swatch's home
 * rides. The shots are the terrain's own, set on its page. Which
 * terrain it rides is the frame's own choice, at the frame's top left, not the camera's: a camera is tuned against any of
 * them. The camera's controls change the ride as it goes. */
export function CameraView({ data }: { data: unknown }) {
  const camera = data as Camera
  const [name, setName] = useState<TerrainName>('home')
  const built = useMemo(() => buildTerrain(TERRAINS[name]), [name])
  const shots = useMemo(() => Object.values(TERRAINS[name].shots), [name])
  return (
    <div className="absolute inset-0">
      <RideView key={name} built={built} made={name} camera={camera} shots={shots} />
      <div className="absolute top-3 left-3 flex items-center gap-2">
        <span aria-hidden="true" className="type-caption text-muted-foreground">Terrain</span>
        <ToggleGroup type="single" variant="outline" aria-label="Terrain ridden" value={name} onValueChange={next => next && setName(next as TerrainName)}>
          {NAMES.map(n => <ToggleGroupItem key={n} value={n} className="type-mono">{n}</ToggleGroupItem>)}
        </ToggleGroup>
      </div>
    </div>
  )
}
