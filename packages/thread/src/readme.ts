import { colourOf } from './colour.ts'
import { colourGroups } from './tokens.ts'

const START = '<!-- colours: made from tokens.ts by `pnpm --filter @brgv/thread build`; do not edit by hand -->'
const END = '<!-- /colours -->'

/** The README's colour table, one row per colour, under its group's heading, from tokens.ts. */
export function colourTable(): string {
  const head = '| Name | Value | Source | Brand token | colourOf |\n|---|---|---|---|---|'
  return Object.entries(colourGroups)
    .map(([group, roles]) => {
      const rows = Object.entries(roles).map(([role, c]) => `| \`${role}\` | \`${c.value}\` | ${c.source} | ${'brand' in c && c.brand ? `\`${c.brand}\`` : ''} | \`${colourOf(role)}\` |`)
      return `### ${group}\n\n${head}\n${rows.join('\n')}`
    })
    .join('\n\n')
}

/** The README with its colour table made afresh. Throws if the README has lost the table's markers. */
export function withColourTable(readme: string): string {
  const start = readme.indexOf(START)
  const end = readme.indexOf(END)
  if (start < 0 || end < start) throw new Error('The README has no colour table markers.')
  return `${readme.slice(0, start + START.length)}\n\n${colourTable()}\n\n${readme.slice(end)}`
}
