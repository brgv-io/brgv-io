# lab

The World Building Lab's screens, which brgv.io's control center hosts.

Role: `app`: it is built with the design system, and agents change it freely. What the roles mean: the root README.

The World Building Lab is where Bhargav and agents build brgv's 3D worlds from a library of elements. It is a Vite and
React app built only from `@brgv/thread`, with no server parts: the control center (`apps/control-center`) loads it in
its window, Vite's dev server while it is built and the built files in `dist` once the app is packaged. So the lab is
in the app from the first day and is never moved there.

For now it is a skeleton with one page, the day-one check (W-034): today's home terrain and its sand, drawn the way
`apps/web` draws them (`src/Dunes.tsx`), with the camera riding the path at 10 m a second so the frame rate means
something. It rides under reduced motion too, since a still frame would measure nothing. The readout at the bottom left
(`src/Readout.tsx`, from thread's badges) says:

- the frames drawn in the last second;
- since the sand arrived and everything was in the frame: how long it has measured, the average frames a second, the
  fewest frames any whole second held, and the longest gap between two frames;
- the screen's refresh rate as the page sees it, and whether three.js draws with WebGPU or WebGL 2.

Hiding the page starts the measuring again, so a pause is never counted as a slow frame.

`pnpm --filter lab dev` runs it at http://localhost:3200, in any browser; `pnpm --filter lab build` writes `dist`.
