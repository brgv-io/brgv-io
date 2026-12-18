/* The lab: its home (the Gallery of worlds, or the gallery of elements beside it), an element's page, a new world, or a
   world's page, by the address's hash; and, over every page, the toasts that say how a round's save went and the one
   dialog that renames a round. */
import { Toaster } from '@brgv/thread/ui/sonner'
import { TooltipProvider } from '@brgv/thread/ui/tooltip'
import { RenameRound } from './rounds/RenameRound.tsx'
import { useRoute } from './route.ts'
import { ElementPage } from './screens/ElementPage.tsx'
import { Gallery } from './screens/Gallery.tsx'
import { NewWorld } from './screens/NewWorld.tsx'
import { WorldPage } from './screens/World.tsx'

export function Lab() {
  const route = useRoute()
  return (
    <TooltipProvider>
      {route.page === 'gallery' && <Gallery tab="worlds" />}
      {route.page === 'elements' && <Gallery tab="elements" />}
      {route.page === 'element' && <ElementPage key={route.element} id={route.element} />}
      {route.page === 'new' && <NewWorld />}
      {route.page === 'world' && <WorldPage key={route.world} route={route} />}
      <RenameRound />
      <Toaster position="bottom-left" />
    </TooltipProvider>
  )
}
