import { Body, Head } from '@/components/Cv'
import { person } from '@/content/cv'
import './page.css'

export default function Me() {
  return (
    <main className="me">
      <a className="mark" href="https://brgv.io" aria-label="brgv"><img src="/brgv.svg" alt="brgv" width={64} height={36} /></a>
      <Head />
      <Body />
      <footer className="end">
        <a href="/bhargav-reddy-v-cv.pdf" download>The CV, as a PDF</a>
        <a href={`mailto:${person.email}`}>Bring an idea.</a>
      </footer>
    </main>
  )
}
