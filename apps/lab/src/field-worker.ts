import { fieldFrom } from '@brgv/loom/field'

/** Works out the sand's field off the page's own thread, so the first frames never wait for it. Asked with a line, a
 * span and a count of cells; answers with the field's numbers, under the `id` it was asked with. The same worker as
 * apps/web's `workers/field.ts`. */
export interface FieldAsk {
  readonly id: number
  readonly line: Float32Array
  readonly span: number
  readonly cells: number
}
export interface FieldAnswer {
  readonly id: number
  readonly data: Float32Array
  readonly tilt: Float32Array
}

const scope = self as unknown as { onmessage: ((e: MessageEvent<FieldAsk>) => void) | null; postMessage(answer: FieldAnswer, transfer: Transferable[]): void }
scope.onmessage = e => {
  const { id, line, span, cells } = e.data
  const { data, tilt } = fieldFrom(line, span, cells)
  scope.postMessage({ id, data, tilt: tilt! }, [data.buffer, tilt!.buffer])
}
