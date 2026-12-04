import type { ComponentType } from 'react'
import { CardView } from './CardView'
import { ColourView } from './ColourView'
import { ComponentPlayground, ComponentView } from './ComponentView'
import { ElementView } from './ElementView'
import { LabView } from './LabView'
import { LogoView } from './LogoView'
import { LookView } from './LookView'
import { MotionView } from './MotionView'
import { RuleView } from './RuleView'
import { TypeView } from './TypeView'

/** Which renderer draws each kind of item. Each one fills the canvas area. A renderer that changes what it draws by itself
 * hands the new data to `set`, so the controls show it too. */
export const RENDERERS: Record<string, ComponentType<{ data: unknown; set?: (data: unknown) => void }>> = {
  colour: ColourView,
  type: TypeView,
  motion: MotionView,
  logo: LogoView,
  element: ElementView,
  component: ComponentView,
  card: CardView,
  rule: RuleView,
  look: LookView,
  lab: LabView,
}

/** Which renderer draws one part of an item live, for each kind that has a playground. */
export const PLAYGROUNDS: Record<string, ComponentType<{ data: unknown; props: Record<string, unknown> }>> = {
  component: ComponentPlayground,
}
