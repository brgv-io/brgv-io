/* The lab: the Gallery, a new world, or a world's page, by the address's hash. */
import { TooltipProvider } from '@brgv/thread/ui/tooltip'
import { useRoute } from './route.ts'
import { Gallery } from './screens/Gallery.tsx'
import { NewWorld } from './screens/NewWorld.tsx'
import { WorldPage } from './screens/World.tsx'

export function Lab() {
  const route = useRoute()
  return (
    <TooltipProvider>
      {route.page === 'gallery' && <Gallery />}
      {route.page === 'new' && <NewWorld />}
      {route.page === 'world' && <WorldPage key={route.world} route={route} />}
    </TooltipProvider>
  )
}
