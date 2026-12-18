/* An element's own page, opened from the gallery of elements: the Workbench mirrored as a world's page is, the column
   at the left and the frame at the right. The frame shows the element alone, live. For one of the kit's, the column
   has its family controls (W-039), and says what it is and how large: a size that is fixed has nothing to set, so it is shown, not asked for. An id the
   kit does not have is an element in progress's, or no element's: `ElementInProgress` shows which. */
import { useMemo, type ReactNode } from 'react'
import { describe, makeElement, type Element3D, type Scene3D } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@brgv/thread/ui/breadcrumb'
import { Button } from '@brgv/thread/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@brgv/thread/ui/empty'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@brgv/thread/ui/table'
import { Workbench } from '@brgv/thread/ui/workbench'
import { ElementView } from '../frame/ElementView.tsx'
import { Frame } from '../frame/Frame.tsx'
import { kitElement, measuresOf } from '../kit/index.ts'
import { useFamily } from '../kit/family.ts'
import { go, hashOf } from '../route.ts'
import { ElementInProgress } from './ElementInProgress.tsx'
import { FamilyControls } from './FamilyControls.tsx'
import { HomeCrumb } from './HomeCrumb.tsx'
import { SavedVersions } from './SavedVersions.tsx'

/** What draws the frame, as the Check line names it to the control center. */
const DRAWING = '@brgv/loom makeElement'

/** The page there is when no element has the id, or the server that keeps it cannot be asked. */
export function NoElement({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-8 sm:py-12">
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>{title}</EmptyTitle>
          <EmptyDescription>{children}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={() => go({ page: 'elements' })}>See the elements</Button>
        </EmptyContent>
      </Empty>
    </main>
  )
}

/** What leads an element's page: where it is, from the control center's home down to the element. */
export function ElementCrumbs({ name }: { name: string }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <HomeCrumb />
        <BreadcrumbItem>
          <BreadcrumbLink href={hashOf({ page: 'gallery' })}>World lab</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink href={hashOf({ page: 'elements' })}>Elements</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage className="wrap-anywhere">{name}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/** One of the kit's elements has no controls of its own: a saved version of it is its look. */
const NO_FIELDS = [] as const
const NO_VALUES = {} as const

export function ElementPage({ id }: { id: string }) {
  const element = kitElement(id)
  return element ? <KitElement element={element} /> : <ElementInProgress id={id} />
}

function KitElement({ element }: { element: Element3D }) {
  const draw = useMemo(() => (scene: Scene3D) => makeElement(scene, element, colourOf), [element])
  const family = useFamily()

  const column = (
    <>
      <SavedVersions element={element.id} name={element.name} fields={NO_FIELDS} values={NO_VALUES} look={family.look} onPick={(_, look) => family.set(look)} />
      <FamilyControls name={element.name} family={family} />
      <section aria-labelledby="element-size" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="element-size" className="type-label text-muted-foreground uppercase">Size, fixed</h2>
          <p className="type-caption text-muted-foreground">Its size never changes, so there is nothing to set.</p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Measure</TableHead>
              <TableHead>Units</TableHead>
              <TableHead>Metres</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {measuresOf(element).map(measure => (
              <TableRow key={measure.name}>
                <TableCell>{measure.name}</TableCell>
                <TableCell className="tabular-nums">{measure.units}</TableCell>
                <TableCell className="tabular-nums">{measure.metres}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </>
  )

  return (
    <Workbench side="right" lead={<ElementCrumbs name={element.name} />} name={element.name} says={element.says} controls={column}>
      <Frame title={element.name} drawing={DRAWING}>
        <ElementView label={`${element.name}: ${describe(element)}`} draw={draw} look={family.look} />
      </Frame>
    </Workbench>
  )
}
