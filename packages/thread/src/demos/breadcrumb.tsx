import { Fragment, type ReactNode } from 'react'
import { SlashIcon } from 'lucide-react'
import { Breadcrumb, BreadcrumbEllipsis, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@brgv/thread/ui/breadcrumb'
import { Row, Specimen } from './specimen.tsx'

/** A trail of links ending at the current page. A `null` step stands for steps left out. */
function Trail({ name, steps, page, separator }: { name: string; steps: (string | null)[]; page: string; separator?: ReactNode }) {
  return (
    <Breadcrumb aria-label={name}>
      <BreadcrumbList>
        {steps.map(step => (
          <Fragment key={step ?? 'hidden'}>
            <BreadcrumbItem>{step ? <BreadcrumbLink href="#breadcrumb">{step}</BreadcrumbLink> : <BreadcrumbEllipsis />}</BreadcrumbItem>
            <BreadcrumbSeparator>{separator}</BreadcrumbSeparator>
          </Fragment>
        ))}
        <BreadcrumbItem>
          <BreadcrumbPage>{page}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

export default function BreadcrumbDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="A short trail">
        <Trail name="Short trail" steps={['Home', 'Projects']} page="Brochure" />
      </Row>
      <Row label="Hidden steps">
        <Trail name="Trail with hidden steps" steps={['Home', null, 'Drafts']} page="Brochure" />
      </Row>
      <Row label="Own separator, an icon">
        <Trail name="Trail with slashes" steps={['Home', 'Projects']} page="Brochure" separator={<SlashIcon />} />
      </Row>
      <Row label="Own separator, a character">
        <Trail name="Trail with dots" steps={['Home', 'Projects']} page="Brochure" separator="·" />
      </Row>
      <Row label="A long trail wraps">
        <Trail name="Long trail" steps={['Home', 'Projects', 'Print work', 'Brochures', 'Drafts']} page="Second draft with notes" />
      </Row>
    </Specimen>
  )
}
