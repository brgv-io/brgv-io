/** Classes for a `ScrollArea` whose contents should fill its height, as a page or a centred frame's contents do. The
 * scroll area lays its contents out as a table so they can be wider than it; this lays them out as a column at least as
 * tall as the box instead, so `flex-1` and centring inside work as they did in a plain scrolling box. */
export const FILL =
  '[&>[data-slot=scroll-area-viewport]>div]:flex! [&>[data-slot=scroll-area-viewport]>div]:min-h-full [&>[data-slot=scroll-area-viewport]>div]:flex-col'
