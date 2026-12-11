/* What a failed Zod parse found, as plain sentences: one voice for the record's check, an element's settings and the
   menu's arguments, whoever wrote the schema. */
import type { z } from 'zod'

/** How the sentences name what was parsed: the whole thing ("The record"), one part of it by its path ("terrain.0.version"),
 * and a part it does not have. */
export interface Names {
  readonly whole: string
  readonly part: (path: string) => string
  readonly unknown: (path: string) => string
}

const valueAt = (input: unknown, path: readonly PropertyKey[]) => path.reduce<unknown>((at, key) => (at as Record<PropertyKey, unknown> | null | undefined)?.[key], input)

/** What Zod calls each kind of value, in plain words. */
const A: Readonly<Record<string, string>> = { number: 'a number', int: 'a whole number', string: 'text', boolean: 'true or false', array: 'a list', object: 'an object', record: 'an object', null: 'null' }

/** What one size limit asks for, by what it measures: a number's value, a text's length, a list's length. */
function limit(origin: string, most: boolean, bound: number | bigint): string {
  if (origin === 'string') return !most && Number(bound) === 1 ? 'must not be empty' : `must be at ${most ? 'most' : 'least'} ${bound} characters long`
  if (origin === 'array' || origin === 'set') return !most && Number(bound) === 1 ? 'must not be empty' : `must hold at ${most ? 'most' : 'least'} ${bound}`
  return `must be at ${most ? 'most' : 'least'} ${bound}`
}

/** A sentence for each thing a failed parse found. `input` is what was parsed, so a missing part is called missing. A
 * schema's own message is used where the fault has no general wording (a pattern, a rule of its own): write those as
 * "must be …". */
export function sentencesOf(error: z.ZodError, input: unknown, names: Names): string[] {
  const found = error.issues.flatMap(issue => {
    const path = issue.path.join('.')
    const part = path ? names.part(path) : names.whole
    if (issue.code === 'unrecognized_keys') return issue.keys.map(key => names.unknown([...issue.path, key].join('.')))
    if (valueAt(input, issue.path) === undefined) return [`${part} is missing.`]
    switch (issue.code) {
      case 'invalid_type':
        return [`${part} must be ${Object.hasOwn(A, issue.expected) ? A[issue.expected] : `a ${issue.expected}`}.`]
      case 'too_big':
        return [`${part} ${limit(issue.origin, true, issue.maximum)}.`]
      case 'too_small':
        return [`${part} ${limit(issue.origin, false, issue.minimum)}.`]
      case 'not_multiple_of':
        return [`${part} must be in steps of ${issue.divisor}.`]
      case 'invalid_value':
        return [`${part} must be ${issue.values.length === 1 ? '' : 'one of: '}${issue.values.map(String).join(', ')}.`]
      default: {
        const message = issue.message.replace(/\.$/, '')
        return [/^(must|may|needs|is|has) /.test(message) ? `${part} ${message}.` : `${part} is not right: ${message}.`]
      }
    }
  })
  return [...new Set(found)]
}
