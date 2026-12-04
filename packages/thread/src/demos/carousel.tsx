import { cn } from 'cn'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@brgv/thread/ui/carousel'
import { Row, Specimen } from './specimen.tsx'

const SLIDES = [1, 2, 3, 4, 5]

function Slides({ label, orientation, basis, loop, buttons = true }: { label: string; orientation: 'horizontal' | 'vertical'; basis?: string; loop?: boolean; buttons?: boolean }) {
  const vertical = orientation === 'vertical'
  return (
    // The previous and next buttons sit 48 px outside the carousel, so the wrapper keeps that much room for them.
    <div key={orientation} className={cn(buttons && (vertical ? 'py-12' : 'px-12'))}>
      <Carousel orientation={orientation} opts={{ align: 'start', loop }} aria-label={label} className={cn('w-full', vertical && 'mx-auto max-w-56')}>
        <CarouselContent className={cn(vertical && 'h-48')}>
          {SLIDES.map(slide => (
            <CarouselItem key={slide} aria-label={`Slide ${slide} of ${SLIDES.length}`} className={basis}>
              <div className={cn('flex items-center justify-center bg-muted text-2xl text-muted-foreground', vertical ? 'h-full' : 'h-32')}>{slide}</div>
            </CarouselItem>
          ))}
        </CarouselContent>
        {buttons && <CarouselPrevious />}
        {buttons && <CarouselNext />}
      </Carousel>
    </div>
  )
}

export default function CarouselDemo({ orientation }: { orientation: 'horizontal' | 'vertical' }) {
  return (
    <Specimen>
      <Row label="One slide at a time" className="flex-col items-stretch">
        <Slides label="One slide at a time" orientation={orientation} />
      </Row>
      <Row label="Two at a time" className="flex-col items-stretch">
        <Slides label="Two at a time" orientation={orientation} basis="basis-1/2" />
      </Row>
      <Row label="Three at a time" className="flex-col items-stretch">
        <Slides label="Three at a time" orientation={orientation} basis="basis-1/3" />
      </Row>
      <Row label="Looping: the buttons never switch off" className="flex-col items-stretch">
        <Slides label="Looping" orientation={orientation} loop />
      </Row>
      <Row label="No buttons: drag only" className="flex-col items-stretch">
        <Slides label="Drag only" orientation={orientation} basis="basis-1/2" buttons={false} />
      </Row>
    </Specimen>
  )
}
