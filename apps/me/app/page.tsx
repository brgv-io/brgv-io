import { Body, Head } from '@/components/Cv'
import { Intro } from '@/components/Intro'
import { PageBar } from '@/components/PageBar'
import { person } from '@/content/cv'
import './page.css'

export default function Me() {
  return (
    <>
    <Intro />
    <PageBar />
    {/* The logo here is a picture made from brgv-poster.svg (320 px wide, four times its size on the page): 28 KB
        to load where the SVG, with its blur, is 351 KB. */}
    <header className="bar">
      <div className="inner">
        <a className="mark" href="https://brgv.io" aria-label="brgv"><img src="/brgv-poster.png" alt="brgv" width={80} height={53} /></a>
      </div>
    </header>
    <main className="me">
      <Head />
      <Body />
      <footer className="end">
        <a href="/bhargav-reddy-v-cv.pdf" download>The CV, as a PDF</a>
        <a href={`mailto:${person.email}`}>Bring an idea.</a>
      </footer>
    </main>
    </>
  )
}
