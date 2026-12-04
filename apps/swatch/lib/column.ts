/** The width of an item's page, which grows with the screen so the preview's frame does. Under 90rem the menu is only
 * its bar, which the page already keeps clear of, so the column fills the page. From 90rem the menu keeps the item's
 * level open beside the bar, up to `--level-max` wide, and the centred column keeps clear of it on both sides.
 * Text under the frame keeps a reading width (`TEXT`) on the frame's left edge. */
export const COLUMN = 'mx-auto w-full max-w-3xl px-4 sm:px-8 lg:max-w-[96rem] min-[90rem]:max-w-[min(96rem,100%_-_2*var(--level-max))]'

/** A section of text under the frame: each child keeps the reading width. */
export const TEXT = '*:max-w-3xl'
