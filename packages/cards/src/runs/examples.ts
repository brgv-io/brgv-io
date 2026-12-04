import type { Runs } from './runs.ts'
import { TEST_S, runsItem, testS } from './test-s.ts'

const runs = (lanes: number, ...legs: [long: number, turn: number][]): Runs => ({ kind: 'runs', lanes, runs: legs.map(([long, turn]) => ({ long, turn })) })
const loop = (lanes: number, twists: number, ...legs: [long: number, turn: number][]): Runs => ({ ...runs(lanes, ...legs), closed: true, twists })

/** The oval's half turns, with straights long enough to hold a full twist on them alone. */
const LONG_OVAL: [long: number, turn: number][] = [[400, 0], [200, 180], [400, 0], [200, 180]]

/** Example cards that show the rules, then the twisted loops. All pass but the refused ones. */
export const EXAMPLES = {
  testS: TEST_S,
  longSweep: runs(3, [50, 0], [300, 60], [50, 0]),
  hairpin: runs(3, [60, 0], [190, 180], [60, 0]),
  chicane: runs(3, [50, 0], [50, 45], [50, 0], [50, -45], [50, 0]),
  oval: { ...runs(3, [100, 0], [200, 180], [100, 0], [200, 180]), closed: true },
  narrow: runs(1, [100, 0], [100, 180], [100, 0], [100, -180], [100, 0]),
  wide: runs(5, [60, 0], [200, 60], [60, 0], [200, -60], [60, 0]),
  grownToFit: runs(3, [50, 0], [100, 180], [50, 0]),
  noRoom: runs(3, [50, 0], [50, 45], [10, 0], [50, -45], [50, 0]),
  mobiusRing: loop(3, 1, [380, 360]),
  smallMobiusRing: loop(1, 1, [190, 360]),
  mobiusOval: loop(3, 1, ...LONG_OVAL),
  mobiusCircle: loop(3, 1, [500, 360]),
  fullTwist: loop(3, 2, ...LONG_OVAL),
  twistTooShort: loop(1, 1, [150, 360]),
} satisfies Record<string, Runs>

export const exampleItems = [
  testS,
  runsItem('long-sweep', 'Long sweep', 'A wide 60° bend over 300 m that leans only a little.', EXAMPLES.longSweep),
  runsItem('hairpin', 'Hairpin at the limit', 'A 180° turn just wider than the tightest bend three lanes allow.', EXAMPLES.hairpin),
  runsItem('chicane', 'Chicane', 'A quick left and right, with the shortest straight between them that lets both ease.', EXAMPLES.chicane),
  runsItem('oval', 'Oval loop', 'Two straights and two half turns, closed, wrapping smoothly where it ends.', EXAMPLES.oval),
  runsItem('narrow', 'Narrow path', 'One lane through two hairpins: the camera comes close and the lean grows.', EXAMPLES.narrow),
  runsItem('wide', 'Wide path', 'Five lanes in a gentle S: the camera rises and stands back.', EXAMPLES.wide),
  runsItem('grown-to-fit', 'Grown to fit', 'A 180° turn in 100 m, tighter than three lanes allow, so the whole path grows to fit: 100, 190, 100 m.', EXAMPLES.grownToFit),
  runsItem('no-room', 'Refused: no room', 'The chicane with 10 m between its turns, too little to ease.', EXAMPLES.noRoom),
  runsItem('mobius-ring', 'Möbius ring', 'One 380 m circle, the tightest three lanes allow, with one half twist: the classic Möbius strip.', EXAMPLES.mobiusRing, 'Möbius'),
  runsItem('small-mobius-ring', 'Small Möbius ring', 'One lane round the shortest whole-tile circle that holds a half twist within the smoothness rule: 190 m.', EXAMPLES.smallMobiusRing, 'Möbius'),
  runsItem('mobius-circle', 'Möbius circle', 'One 360° run, 500 m round, with one half twist. With more lanes it grows to fit.', EXAMPLES.mobiusCircle, 'Möbius'),
  runsItem('mobius-oval', 'Möbius oval', 'An oval loop with one half twist: once round, you are on the other face; twice round, back where you began.', EXAMPLES.mobiusOval, 'Möbius'),
  runsItem('full-twist', 'Full twist', 'The Möbius oval with two half twists: it turns right over and closes with its two faces as they began.', EXAMPLES.fullTwist, 'Möbius'),
  runsItem('twist-too-short', 'Refused: twist too short', 'A one-lane loop 150 m round, too short to turn a half twist within the smoothness rule.', EXAMPLES.twistTooShort, 'Möbius'),
]
