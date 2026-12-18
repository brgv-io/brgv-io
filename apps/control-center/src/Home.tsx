/* The control center's Home: the brgv mark, a card for each lab with what the lab says about itself, and how brgv.io's
   server is. A lab's card opens the lab; its pages lead back here with Home in their breadcrumb. */
import { Logo } from '@brgv/logo/react'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { hashOfLab, LABS, type LabEntry } from './labs.ts'
import { Server } from './Server.tsx'

function LabCard({ lab }: { lab: LabEntry }) {
  const open = () => void (location.hash = hashOfLab(lab))
  return (
    <Card
      role="link"
      tabIndex={0}
      aria-label={`Open ${lab.name}`}
      onClick={open}
      onKeyDown={event => event.key === 'Enter' && open()}
      className="cursor-pointer transition-colors hover:bg-muted/50"
    >
      <CardHeader>
        <CardTitle className="type-heading">{lab.name}</CardTitle>
        <CardDescription>{lab.line}</CardDescription>
      </CardHeader>
      <CardFooter>
        <lab.Summary />
      </CardFooter>
    </Card>
  )
}

export function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-8 sm:py-12">
      <header className="flex flex-col gap-6">
        <Logo look="brgv-small" className="h-8 w-auto self-start" />
        <div className="flex flex-col gap-1">
          <h1 className="type-title">Control center</h1>
          <p className="type-body text-muted-foreground">Every lab brgv.io is built in, and the server they share.</p>
        </div>
      </header>

      <section aria-label="Labs" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {LABS.map(lab => <LabCard key={lab.id} lab={lab} />)}
      </section>

      <Server />
    </main>
  )
}
