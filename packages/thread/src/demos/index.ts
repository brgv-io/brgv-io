'use client'
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { ChoicesOf, ComponentName } from '../components.ts'
import type { RuleName } from '../rules.ts'

/** Each component's demo, loaded when first shown. A demo takes its component's choices as props. */
export const DEMOS: { readonly [Name in ComponentName]: LazyExoticComponent<ComponentType<ChoicesOf<Name>>> } = {
  button: lazy(() => import('./button.tsx')),
  'button-group': lazy(() => import('./button-group.tsx')),
  toggle: lazy(() => import('./toggle.tsx')),
  'toggle-group': lazy(() => import('./toggle-group.tsx')),
  input: lazy(() => import('./input.tsx')),
  textarea: lazy(() => import('./textarea.tsx')),
  'input-group': lazy(() => import('./input-group.tsx')),
  'input-otp': lazy(() => import('./input-otp.tsx')),
  field: lazy(() => import('./field.tsx')),
  label: lazy(() => import('./label.tsx')),
  checkbox: lazy(() => import('./checkbox.tsx')),
  'radio-group': lazy(() => import('./radio-group.tsx')),
  switch: lazy(() => import('./switch.tsx')),
  slider: lazy(() => import('./slider.tsx')),
  controls: lazy(() => import('./controls.tsx')),
  select: lazy(() => import('./select.tsx')),
  'native-select': lazy(() => import('./native-select.tsx')),
  combobox: lazy(() => import('./combobox.tsx')),
  calendar: lazy(() => import('./calendar.tsx')),
  workbench: lazy(() => import('./workbench.tsx')),
  card: lazy(() => import('./card.tsx')),
  separator: lazy(() => import('./separator.tsx')),
  'aspect-ratio': lazy(() => import('./aspect-ratio.tsx')),
  resizable: lazy(() => import('./resizable.tsx')),
  'scroll-area': lazy(() => import('./scroll-area.tsx')),
  'metal-card': lazy(() => import('./metal-card.tsx')),
  collapsible: lazy(() => import('./collapsible.tsx')),
  accordion: lazy(() => import('./accordion.tsx')),
  item: lazy(() => import('./item.tsx')),
  direction: lazy(() => import('./direction.tsx')),
  tabs: lazy(() => import('./tabs.tsx')),
  stepper: lazy(() => import('./stepper.tsx')),
  breadcrumb: lazy(() => import('./breadcrumb.tsx')),
  pagination: lazy(() => import('./pagination.tsx')),
  'navigation-menu': lazy(() => import('./navigation-menu.tsx')),
  menubar: lazy(() => import('./menubar.tsx')),
  sidebar: lazy(() => import('./sidebar.tsx')),
  command: lazy(() => import('./command.tsx')),
  'wheel-menu': lazy(() => import('./wheel-menu.tsx')),
  dialog: lazy(() => import('./dialog.tsx')),
  'alert-dialog': lazy(() => import('./alert-dialog.tsx')),
  sheet: lazy(() => import('./sheet.tsx')),
  drawer: lazy(() => import('./drawer.tsx')),
  popover: lazy(() => import('./popover.tsx')),
  'hover-card': lazy(() => import('./hover-card.tsx')),
  tooltip: lazy(() => import('./tooltip.tsx')),
  'dropdown-menu': lazy(() => import('./dropdown-menu.tsx')),
  'context-menu': lazy(() => import('./context-menu.tsx')),
  alert: lazy(() => import('./alert.tsx')),
  sonner: lazy(() => import('./sonner.tsx')),
  progress: lazy(() => import('./progress.tsx')),
  spinner: lazy(() => import('./spinner.tsx')),
  skeleton: lazy(() => import('./skeleton.tsx')),
  empty: lazy(() => import('./empty.tsx')),
  table: lazy(() => import('./table.tsx')),
  chart: lazy(() => import('./chart.tsx')),
  avatar: lazy(() => import('./avatar.tsx')),
  badge: lazy(() => import('./badge.tsx')),
  kbd: lazy(() => import('./kbd.tsx')),
  carousel: lazy(() => import('./carousel.tsx')),
  message: lazy(() => import('./message.tsx')),
  'message-scroller': lazy(() => import('./message-scroller.tsx')),
  bubble: lazy(() => import('./bubble.tsx')),
  attachment: lazy(() => import('./attachment.tsx')),
  marker: lazy(() => import('./marker.tsx')),
  trace: lazy(() => import('./trace.tsx')),
  questionnaire: lazy(() => import('./questionnaire.tsx')),
  'code-block': lazy(() => import('./code-block.tsx')),
  arrive: lazy(() => import('./arrive.tsx')),
  trail: lazy(() => import('./trail.tsx')),
}

type Playground = ComponentType<Record<string, unknown>>

const playground = (load: () => Promise<{ Playground: unknown }>) => lazy(() => load().then(m => ({ default: m.Playground as Playground })))

/** The demos that also draw one part live, with props a viewer sets: each demo's `Playground`. Only a component
 * without choices has one: a component's choices are its live controls, and a Playground would repeat them. */
export const PLAYGROUNDS: { readonly [Name in ComponentName]?: LazyExoticComponent<Playground> } = {
  button: playground(() => import('./button.tsx')),
  badge: playground(() => import('./badge.tsx')),
  switch: playground(() => import('./switch.tsx')),
  alert: playground(() => import('./alert.tsx')),
  card: playground(() => import('./card.tsx')),
  avatar: playground(() => import('./avatar.tsx')),
  marker: playground(() => import('./marker.tsx')),
  separator: playground(() => import('./separator.tsx')),
}

/** Each rule's demo, the way before it beside brgv's, loaded when first shown. */
export const RULE_DEMOS: { readonly [Name in RuleName]: LazyExoticComponent<ComponentType> } = {
  'blue-is-state': lazy(() => import('./rules/blue-is-state.tsx')),
  arrival: lazy(() => import('./rules/arrival.tsx')),
  'one-muted': lazy(() => import('./rules/one-muted.tsx')),
  'reading-left': lazy(() => import('./rules/reading-left.tsx')),
}
