# me

me.brgv.io: the CV as a page, and the printable CV it is made into a PDF from.

Role: `app`: it is built with the design system, and agents change it freely. What the roles mean: the root README.

The CV's words are `content/cv.ts`, drawn by `components/Cv.tsx`: as a page at `/`, after its introduction
(`components/Intro.tsx`), and laid out for A4 at `/cv`, which is what the PDF is printed from. `pnpm --filter me dev` runs it at http://localhost:3010.

`scripts/pdf.mjs` prints `/cv` to A4 PDFs while the dev server runs: `node apps/me/scripts/pdf.mjs` writes
`public/bhargav-reddy-v-cv.pdf`, with no phone number. The phone number never enters the repository or the site; how to
make a private copy with it is at the top of the script.
