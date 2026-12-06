import { colours } from './tokens.ts'
import { fieldsOf, type Docs, type Example, type Item, type Prop } from '@brgv/item'

/** Where an item made of data is exported from, and how it is used. */
export interface DataSource {
  /** The name it is exported under, such as `TILE`. */
  readonly name: string
  /** The package it is imported from. */
  readonly from: string
  /** Where its code is, from the repository's root. */
  readonly source: string
  readonly examples?: readonly Example[]
}

/** The docs of an item made of data, read from its controls: each control is a prop at its path, with its range or
 * its values and its default; its data is the first example; the colour roles it names are its tokens. */
export function docsOfData(item: Item, { name, from, source, examples = [] }: DataSource): Docs {
  const props: Prop[] = fieldsOf(item.controls).map(field =>
    field.type === 'number'
      ? { name: field.path, type: 'number', default: String(field.default), required: false, says: `${field.title}: ${field.min} to ${field.max}, in steps of ${field.step}.` }
      : { name: field.path, type: 'string', values: field.options, default: field.default, required: false, says: `${field.title}.` },
  )
  return {
    import: `import { ${name} } from "${from}"`,
    parts: [{ name, renders: item.kind, attributes: [], props }],
    examples: [{ label: 'Its data', code: `const ${name} = ${JSON.stringify(item.data, null, 2)}` }, ...examples],
    tokens: [...new Set(stringsIn(item.data).filter(s => Object.hasOwn(colours, s)))].sort().map(role => `--${role}`),
    source,
  }
}

function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringsIn)
  return []
}
