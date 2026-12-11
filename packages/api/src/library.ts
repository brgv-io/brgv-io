/* The library as the server knows it (W-026): the element versions in the code the server runs. The lab and `brgv`
   have the library in their own code; this says which versions a record may name and still be saved here. */
import { z } from 'zod'
import { Listed } from '@brgv/world'
import { answers, fn } from './function.ts'

export const list = fn({
  name: 'library_list',
  module: 'library',
  description: "Lists the element versions this server knows, element by element, oldest version first. A whole version comes with what it is, where it can go, what it needs and gives, its stages, its settings as JSON Schema and its defaults, which is how an agent learns what it can set. A pruned version comes by name and number alone: a record on it is refused.",
  args: z.strictObject({}),
  answer: answers({ elements: z.array(Listed) }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const functions = [list] as const
