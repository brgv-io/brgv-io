import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@brgv/thread/ui/pagination'
import { Row, Specimen } from './specimen.tsx'

type PagesProps = {
  name: string
  /** The numbered pages in order. A `null` stands for pages left out. */
  pages: (number | null)[]
  current?: number
  arrows?: boolean
  /** Words for previous and next, in place of the component's own. */
  words?: [string, string]
}

function Pages({ name, pages, current, arrows = true, words }: PagesProps) {
  return (
    <Pagination aria-label={name}>
      <PaginationContent className="flex-wrap justify-center">
        {arrows && (
          <PaginationItem>
            <PaginationPrevious href="#pagination" text={words?.[0]} />
          </PaginationItem>
        )}
        {pages.map((page, index) => (
          <PaginationItem key={index}>
            {page === null ? (
              <PaginationEllipsis />
            ) : (
              <PaginationLink href="#pagination" isActive={page === current}>
                {page}
              </PaginationLink>
            )}
          </PaginationItem>
        ))}
        {arrows && (
          <PaginationItem>
            <PaginationNext href="#pagination" text={words?.[1]} />
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  )
}

export default function PaginationDemo() {
  return (
    <Specimen>
      <Row label="Previous, pages, next">
        <Pages name="Pages near the start" pages={[1, 2, 3, null]} current={2} />
      </Row>
      <Row label="Deep in a long list">
        <Pages name="Pages in the middle" pages={[1, null, 6, null, 20]} current={6} />
      </Row>
      <Row label="Numbers only">
        <Pages name="Numbered pages" pages={[1, 2, 3, 4, 5]} current={3} arrows={false} />
      </Row>
      <Row label="Previous and next only, own words">
        <Pages name="Older and newer" pages={[]} words={['Older', 'Newer']} />
      </Row>
    </Specimen>
  )
}
