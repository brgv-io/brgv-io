import { Body, Head } from '@/components/Cv'
import { Intro } from '@/components/Intro'
import { person } from '@/content/cv'
import './page.css'

export default function Me() {
  return (
    <>
    <Intro />
    <header className="bar">
      <div className="inner">
        <a className="mark" href="https://brgv.io" aria-label="brgv"><img src="/brgv-poster.svg" alt="brgv" width={80} height={53} /></a>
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
