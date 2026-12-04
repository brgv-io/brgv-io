import type { Path } from './path.ts'
import { distance } from './vector.ts'
import { say } from './words.ts'

/** One end of a path, by the path's id. */
export interface End {
  readonly path: string
  readonly at: 'start' | 'end'
}

/** A place where the ends of several paths meet. */
export interface Junction {
  readonly id: string
  readonly ends: readonly End[]
}

/** Paths joined at junctions: one path is a strip, a tree is forks, a star is a hub, a graph is an open place. */
export interface Network {
  readonly paths: Readonly<Record<string, Path>>
  readonly junctions: readonly Junction[]
}

/** How far apart, in metres, the ends at a junction may be. */
export const JUNCTION_TOLERANCE = 0.01

const endOf = (p: Path, at: End['at']) => (at === 'start' ? p.frameAt(0).at : p.end.at)

/** What is wrong with a network, in sentences: junctions whose ends do not meet in space. Empty when nothing is. */
export function networkProblems(network: Network): string[] {
  const found: string[] = []
  for (const junction of network.junctions) {
    const known = junction.ends.filter(end => {
      if (Object.hasOwn(network.paths, end.path)) return true
      found.push(`Junction "${junction.id}" names the path "${end.path}", which the network does not have.`)
      return false
    })
    const [first, ...rest] = known
    for (const end of rest) {
      const gap = distance(endOf(network.paths[first.path], first.at), endOf(network.paths[end.path], end.at))
      if (gap > JUNCTION_TOLERANCE) {
        found.push(`At junction "${junction.id}" the ${end.at} of "${end.path}" is ${say(gap)} m from the ${first.at} of "${first.path}"; they must meet.`)
      }
    }
  }
  return found
}
