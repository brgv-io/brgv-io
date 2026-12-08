/* The change a write command will make, line by line: what goes, what comes, and a little of what stays around them,
   so a person reads the change itself before the app writes it. */

export interface Line {
  readonly kind: 'same' | 'gone' | 'new' | 'skip'
  readonly text: string
}

// How many unchanged lines to keep around each change.
const AROUND = 2

/** The lines of `after` against `before`, by their longest common run: changes with a little around them, and the
 * long unchanged stretches between folded into one line saying how many. */
export function diff(before: string, after: string): Line[] {
  const a = before.replace(/\n$/, '').split('\n')
  const b = after.replace(/\n$/, '').split('\n')
  // The length of the longest common run from each pair of places onward.
  const run = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) run[i]![j] = a[i] === b[j] ? run[i + 1]![j + 1]! + 1 : Math.max(run[i + 1]![j]!, run[i]![j + 1]!)
  const all: Line[] = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      all.push({ kind: 'same', text: a[i++]! })
      j++
    } else if (i < a.length && (j === b.length || run[i + 1]![j]! >= run[i]![j + 1]!)) all.push({ kind: 'gone', text: a[i++]! })
    else all.push({ kind: 'new', text: b[j++]! })
  }
  // Keep the unchanged lines near a change; fold the rest.
  const near = all.map((_, k) => all.slice(Math.max(0, k - AROUND), k + AROUND + 1).some(l => l.kind !== 'same'))
  const shown: Line[] = []
  for (let k = 0; k < all.length; k++) {
    if (all[k]!.kind !== 'same' || near[k]) shown.push(all[k]!)
    else if (shown.at(-1)?.kind !== 'skip') {
      let n = 0
      while (k + n < all.length && all[k + n]!.kind === 'same' && !near[k + n]) n++
      // One line is shown as it is: folding it saves nothing.
      if (n === 1) shown.push(all[k]!)
      else {
        shown.push({ kind: 'skip', text: `${n} lines the same` })
        k += n - 1
      }
    }
  }
  return shown
}

/** Whether the change changes anything. */
export const changes = (lines: readonly Line[]) => lines.some(l => l.kind === 'gone' || l.kind === 'new')
