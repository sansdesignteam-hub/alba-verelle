# Alba Verelle

Landing page for a ring. A concept project by Sans Brothers.

Next.js (App Router), Tailwind v4 and GSAP ScrollTrigger. Every route is static.

```bash
npm install
npm run dev
npm run build && npm start
```

## Where things are

- `lib/content.ts`: the copy, and `AT`, the place of each view in screens of scroll.
- `lib/journey.ts`: the motion. One scrubbed number (`state.v`) drives every scene, so any scroll position always gives the same picture.
- `lib/ring.ts`: plays the turning ring, picture by picture, on one canvas. It travels from the hero to the fingertip; from there the ring is part of the hand photo (`components/Story.tsx`), with `public/masks` putting the band around the finger.
- `lib/dive.ts`, `lib/worn.ts`: from the statement to the hand on silk. The camera flies to the stone in pictures (`public/dive`, rendered by `scripts/ring/dive.py` and built by `scripts/dive.mjs`), and the window in its table grows into the light of "Made to be yours". The hand is the one from Story, on the same skeleton (`lib/hand.ts`).
- `components/Nav.tsx`: one row on wide screens. On phones the links sit at the bottom; `--bar` and `--dock` in `app/globals.css` are the heights the layout keeps free.
- `components/`: one file per scene.
- `app/globals.css`: tokens, layout, and the two page modes. With `html.motion` the scenes share one fixed stage. Without it (no JavaScript) they stack as normal sections.
- `art/`: image masters. After changing one, run `node scripts/images.mjs` to rebuild `public/img` and `lib/images.json` (or `npm run images -- <name>` for some of them).
- `scripts/ring/`: the ring itself, a 3D model for Blender's Python module (`pip install bpy`). `frames.py` renders the metal and sets in the stone, which `gem.py` traces facet by facet, `compose.py` turns the renders into the masters in `art/`, and `scripts/frames.mjs` builds the turn in `public/ring`.

## Rules

- Two page colors only: light grey `#E4E7EA` and ink `#1D2126`. Ivory only inside the pictures of "Made to be yours".
- At 1440 x 810 each view matches its Figma frame, except the navigation, which is newer than Figma.
- Every scene fits one screen. Photos are never scaled down to fit short screens; the layout adapts.
- `main` is production. Work on a branch; the preview is https://alba-verelle-sans-brothers.vercel.app.
