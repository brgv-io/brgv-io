// Prints /cv to A4 PDFs with the headless shell the checks use (checks/browser.mjs).
//
//   pnpm --filter me dev                                   # in another tab
//   node apps/me/scripts/pdf.mjs                           # public/bhargav-reddy-v-cv.pdf, no phone number
//   PHONE="+91 …" node apps/me/scripts/pdf.mjs --private <file.pdf>   # also a private copy with the phone number
//
// The phone number never enters the repository or the site: it comes from the environment, for the private copy only.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { launch, wait } from '../../../checks/browser.mjs'

const url = process.env.CV_URL ?? 'http://localhost:3010/cv'
const publicFile = fileURLToPath(new URL('../public/bhargav-reddy-v-cv.pdf', import.meta.url))
const at = process.argv.indexOf('--private')
const privateFile = at > -1 ? process.argv[at + 1] : undefined
if (privateFile && !process.env.PHONE) throw new Error('A private copy needs PHONE in the environment.')

// A4 is 8.27 × 11.69 in. At 0.75 the 1059 px page of cv.css fills the width exactly.
const options = { printBackground: true, paperWidth: 8.27, paperHeight: 11.69, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, scale: 0.75, preferCSSPageSize: false }

const browser = await launch({ port: 9341, width: 1059, height: 1400 })
try {
  await browser.goto(url)
  await browser.send('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true })
  await wait(300)
  const print = async () => Buffer.from((await browser.send('Page.printToPDF', options)).data, 'base64')
  writeFileSync(publicFile, await print())
  console.log(`Wrote ${publicFile}`)
  if (privateFile) {
    await browser.send('Runtime.evaluate', { expression: `document.querySelector('[data-phone]').textContent = ${JSON.stringify(process.env.PHONE)}` })
    writeFileSync(privateFile, await print())
    console.log(`Wrote ${privateFile}`)
  }
  if (browser.logs.length) console.log(browser.logs.join('\n'))
} finally {
  await browser.close?.()
}
