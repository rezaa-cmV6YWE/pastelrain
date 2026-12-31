# Repository Guidelines

## Project Overview

`pastelrain` is a TanStack Start app (React 19, SSR) deployed to Cloudflare Workers: Rezaa's portfolio. It was scaffolded with create-tanstack-app (`.cta.json`: file-router, Tailwind, `cloudflare` add-on, no examples).

It is being completely redesigned on the branch `redesign`, section by section: each section is concepted, approved by the user and only then built. The direction is in `PRODUCT.md` (pastel, on dark pastel blue, with rain) and the design system in `DESIGN.md` (its sidecar is `.impeccable/design.json`; update both together). The paper-cut seaside design before it is archived on the branch `coast` (its own Worker, `coast.pastelrain.com`), and the scroll story before that on `summer`. The `/` route renders, so far:

1. `RainOpening` (`src/components/rain-scene/`): an anime girl under a clear umbrella in pastel rain, her back to us, in front of a huge "Re:". She lifts the umbrella and looks over her shoulder at the visitor. One line of text: "I’m Rezaa, a software engineer."
2. `About` (`src/components/about/`), its child, scrolling over it on a small slip of fogged glass: a heading, a paragraph, the résumé and the email. The opening's stage stays pinned behind it, and the same model turns around into a close-up on the left (above, on phones), playing the "Shy" animation.
3. `Skills` (`src/components/skills/`), its second child: the categories on a slip of glass, each opening onto its skills. The same model turns her left side to us, leaning, her tail swept in front (the user's reference picture).

The project, not-found and error pages still have the old paper-cut look. Until the next sections exist, the home page links to no project and only one contact, so `redesign` must not go to `main` yet.

`README.md` is the human-facing overview: the site, the stack, setup, scripts, layout, where content lives, and commits/releases; keep it in step when those change.

## Architecture & Data Flow

- **Request path:** Cloudflare Worker (`wrangler.jsonc` → `main: @tanstack/react-start/server-entry`) → TanStack Start SSR → router from `src/router.tsx` → route tree in `src/routeTree.gen.ts` → route components in `src/routes/`.
- **Root shell:** `src/routes/__root.tsx` uses `createRootRoute({ head, shellComponent: RootDocument })`.
  - `head` sets the title, description, robots (`max-image-preview:large`), theme colour, favicons and Open Graph/Twitter card tags, and links the CSS via `import appCss from '../styles.css?url'`. Social cards need absolute URLs, so `site` (`https://pastelrain.com`) prefixes the canonical links and the card image, `src/assets/og.jpg` (1200×630, a screenshot of the opening in minimal motion without the switch; retake it if the opening changes). `site`, `title`, `description` and `image` are exported for the index route's JSON-LD. Each route sets its own canonical link (`/` in `routes/index.tsx`, the project page in `routes/projects.$slug.tsx`): links aren't deduplicated like meta, so a root one would sit beside them.
  - `src/routes/index.tsx`'s `head` adds the structured data (`profile`): a JSON-LD `@graph` of the WebSite, the ProfilePage and the Person (name, job title from `role` in `src/content/profile.ts`, with no employer while between jobs, `sameAs` from the `https://` contacts, `knowsAbout` from `skills`), so it follows those data files. It goes through router-core's `'script:ld+json'` meta entry, which `HeadContent` renders as an escaped `<script type="application/ld+json">`; react-router types `meta` as `<meta>` props only, hence the cast. Being on the index route, it never renders on the not-found or error pages. The `h1`'s screen-reader text (`rain-scene/index.tsx`) names him too; the visible word stays "Re:". This `head` also sets the home page's own dark `theme-color` and `color-scheme`, which replace the root's.
  - `public/` is served at the site root, unhashed. It holds the favicons, `resume.pdf` (the résumé, at the stable URL `/resume.pdf`; built outside the repo, by career-ops), `sitemap.xml` (`/` and the project pages; add a project's URL with the project) and `robots.txt`, which holds only the `Sitemap:` line: Cloudflare's managed robots.txt, on for the zone, prepends its own `User-agent` block to it. The favicons: `favicon.svg` ("Re:" in navy Shippori Mincho 600 on `palette.sky`, the glyphs as outlines, since a favicon can't load the web font), `favicon.ico` (16/32/48 PNGs rendered from it, linked with `sizes="32x32"` so browsers that read SVG icons prefer the SVG) and `apple-touch-icon.png` (180×180, square corners: iOS rounds them).
  - `RootDocument` renders `<html>`, `<HeadContent />`, `<ReactLenis root />`, then inside `<MotionMode>` (`scene-kit/motion-mode.tsx`) the children and TanStack devtools (only in dev, `import.meta.env.DEV`, trigger at the top-left so it stays clear of the contacts), and `<Scripts />`.
- **Router:** `src/router.tsx` exports `getRouter()`, which is the Start convention; do not rename it to `createRouter`.
  - Options: `scrollRestoration: true`, `defaultPreload: 'intent'`, `defaultPreloadStaleTime: 0`, `defaultNotFoundComponent: NotFoundPage` and `defaultErrorComponent: ErrorPage` (`src/components/halt-scene/`). Being router defaults, they also cover a route without its own `notFoundComponent`/`errorComponent`, and the root's render inside `RootDocument`. An unmatched URL answers 404 on SSR; the root `head` reads the root match's `_notFound` (router-core's only flag for a global not-found) to title it "Not on this line · Re:" with `robots: noindex`.
  - The `declare module '@tanstack/react-router' { interface Register { ... } }` block provides type-safe links. Keep it.
- **Vite plugin order** (`vite.config.ts`), which matters: `devtools()` → `cloudflare({ viteEnvironment: { name: 'ssr' } })` → `tailwindcss()` → `tanstackStart()` → `viteReact()`. `resolve.tsconfigPaths: true` is enabled.
- **Analytics:** Umami, self-hosted at `umami.pastelrain.com` (cookieless, so no consent banner), configured in `src/analytics.ts`. `RootDocument` renders two scripts in `<head>`, only in production (`import.meta.env.DEV` off; not through the route's `head`, whose scripts the router adds again on every navigation, so each new copy of the tracker counted everything once more): the tracker (`script.js`) and the recorder (`recorder.js`, session replays and heatmaps; whether each is on, and its sample rate and masking, are set in Umami and fetched by the recorder). `data-domains` limits the tracker to `pastelrain.com`, so `pnpm preview` on localhost records nothing; the recorder has no domain filter, but it waits for the tracker's session (`umami.getSession().cache`, gives up after 5 s), so it records nothing there either. Clicks are `data-umami-event` attributes: `contact` (`contact`: the label), `resume` (no data), `version` (`version`: the host, in Contact's corner), `project-link` (`project`, `link`, `from`: `card` on Work or `page` on a project page), `project-more` (`project`) and `motion` (`mode`: the mode the motion toggle switches to). `motion-slow` (`fps`) is sent when the load's frame probe turns motion down (`scene-kit/motion-mode.tsx`). `reach-about` and `reach-skills` (no data) are each sent once per page load when that section has scrolled in (`milestones` in `rain-scene/index.tsx`); the old sections' other `reach-*` milestones are retired. To test it, load the preview with an init script that removes the tracker's `data-domains` and stubs `fetch` for `/api/send` and `/api/record` so nothing reaches Umami.
- **Styling:** Tailwind v4, CSS-first (`src/styles.css`: `@import 'tailwindcss'` plus an `@theme` block). There is no `tailwind.config.*`.
- **Animation:** the `motion` package (`motion/react`). Follow `.agents/skills/motion/` guidance. 3D is plain `three`; follow `.agents/skills/threejs-*`.
- **Smooth scrolling:** Lenis (`lenis`, `lenis/react`) is mounted once as `<ReactLenis root />` in `__root.tsx`, and its stylesheet is `@import`ed in `src/styles.css`.
  - It smooths wheel and trackpad scrolling on the window. Touch keeps native scrolling.
  - Its wheel smoothing is off in minimal motion: `MotionMode` sets `lenis.options.smoothWheel`, which Lenis reads on every wheel event (its own `respectReducedMotion` only makes programmatic scrolls instant).
  - Motion's `useScroll` reads the window scroll. Don't add a second scroll container.
- **Device limits**, learned on the old designs (`AGENTS.md` on `coast` has the full story):
  - iPhones kill the page's process ("A problem repeatedly occurred") when layers or buffers take too much memory, and only a real iPhone shows it: Playwright's WebKit on a Mac didn't. Test big visuals on one before they go to `main`.
  - SVG and CSS filters re-run whenever their layer repaints; WebKit draws them in software. `.pr-paper` (a lone drop-shadow, off on iOS) is the only one on the paper art.
  - Never read layout (`getBoundingClientRect`) every frame of an animation.
  - Measure with a production build in a visible GPU browser at 2× DPR.
- **Mobile toolbar:** phone browsers collapse their toolbar on scrolling, which changes `innerHeight` and `dvh` and fires `resize`; browsers built on an iOS web view (Arc) change `svh` and `lvh` too. So layout uses `--screen` (one screen, the toolbar showing) and `--view-h` (the toolbar hidden), px heights `useStableScreen` (`scene-kit/screen.ts`) keeps still on `<html>`, with `svh`/`lvh` fallbacks in `src/styles.css` for SSR. Never use viewport units.

## Key Directories

- `src/routes/`: file-based routes. `__root.tsx` is the document shell, `index.tsx` is `/` and `projects.$slug.tsx` is a project page (an unknown slug throws `notFound()`, so it answers 404; its own `head` gives it the not-found title and `noindex`, since the root's `_notFound` flag only marks a global not-found).
- `src/components/rain-scene/`: the opening.
  - `pastel.ts`: the redesign's colours. New sections use these, not `scene-kit/palette.ts`.
  - `index.tsx` (`RainOpening`): one `--screen`, a size container: its text is sized in `cqw`/`cqh`, and `tall:` (`src/styles.css`, matched by `tallAspect` in `scene.ts`) moves the line to the top on phones. The splash is a fogged window (`glass.tsx`) whose `backdrop-filter` blur follows `--fog`, set from `createRainScene`'s `progress`. Behind it lies `rain-glimpse-*.webp`, a tiny copy of the scene's first frame (the still has another pose, so swapping it for the canvas showed); retake both if that frame changes. The glass clears fully only over an opaque, prepared frame; the splash mark moves into the heading before the canvas draws it. Don't fade a parent of the glass: `opacity` there cuts `backdrop-filter` off from the page. Failure, the twelve-second deadline, and “Continue to site” abandon that attempt and show the rendered still until full motion is selected. Minimal motion fades the glass onto that still with a CSS drizzle; it does not start WebGL. `live.tsx` imports the 3D scene only in full motion and releases it when the mode changes. `probeFrames` turns motion down under 30 fps.
  - `RainOpening` takes the rest of the page as `children`. Its `<section>` is a sticky stage, `--view-h` tall, that they scroll over; `scroll.ts` (`useStageProgress`) is how far, and everything in the transitions is placed by it: 0 at the opening, 1 at About, 2 at Skills. Each direct child is one section and one `Leg` of scroll (`legsOf`), so don't wrap them; one more section also needs its pose, word and still. Their wrapper is at least `--view-h` tall too: `--screen` is shorter, and with a phone's toolbar collapsed the page ended before progress reached 1, so a swipe couldn't leave About. `children` are `inert` under the splash, set in an effect so the links work without JavaScript.
  - `play.ts` (`usePlayedScroll`): once the canvas is live, one wheel swipe, touch swipe or key press plays the whole scroll to the next section or back (the user's design, from `coast`'s steps), so the scene never rests halfway; a scrollbar or a focused link that stops halfway plays on. Within a section taller than the screen the page scrolls natively, except for a finger that can reach its edge (within a screen of its top on the way up, anywhere on the way down if a section follows): there the script owns the whole gesture (it drags the page 1:1, glides on, stops at the edge, and plays on once pulled past it). A finger that has played a move does nothing more until it lifts. Never scroll the page from script while the browser has the finger: clamping a native drag at the top stuttered on phones. A wheel's momentum doesn't count as a new swipe. It moves the window with Motion's `animate`: Lenis turns its own programmatic scrolls into jumps when the system prefers reduced motion, even with Full chosen. `pr-playing` on `<html>` stops a phone's fling meanwhile. The sections' wrapper has `overflow-anchor: none`: with a phone's toolbar showing, scroll anchoring followed Skills' menu as it grew upward, and the player took that for a scroll back to About. Minimal motion and the still fallback scroll natively between three stills (`shy.webp` and `showcase.webp` are the second and third), through a mist of the sky's colours.
  - `scene.ts` (`createRainScene`): plain three.js, imperative. Per frame: `shade` draws her outline and the umbrella's into a 256 px target and blurs it, for the shadow they cast on the sky and the mark; the girl, the sky and the mark render into `behind` (colour and depth); `misty` keeps a quarter-size blurred copy of that for the mist on the plastic; then `behind` goes on screen, and the plastic canopy, which refracts it, and the rain draw over it. The shade pass uses a flat override material rather than evaluating her materials twice. `compileAsync` and one hidden frame come before it resolves; without them the first frame froze for seconds. `maxPixels` and the 8-bit sRGB target are what keep a 2× laptop smooth. The move to About dropped frames on the user's phone; what keeps it light there: no antialiasing on the canvas itself and two samples instead of four in `behind` on a `dense` screen, her shadow drawn every other frame, and `behind` drawn at `movingDetail` into a part of itself (`seen`) while a touch screen moves. Prepare anything first seen on the way (`glows.compile` and one draw before the reveal): the lights' shader was built mid-move and froze it. To measure, time `render()` followed by a one-pixel `readPixels`; frame times in script include waiting for the GPU. The canvas's "Re:" (`drawMark`) is drawn exactly over the HTML one, so it can be refracted. `createLetters` blurs it at three depths of focus once per layout and `createMark` only blends them: blurring it every frame, and mipmaps of `behind` for the mist, halved the frame rate at 2×. `drawMark` measures the `mark` span, so keep `font-kerning: none` on it. Ellen's finger poses come from her authored idles. The umbrella follows her palm and her wrist follows the shaft (`ellen.ts`), so the closed fingers stay aligned with the handle during the look-back. Her story idle is layered onto the shoulder turn as rotation offsets, leaving the umbrella hand posed. The free arm takes its elbow, wrist and finger pose from her idle and hangs alongside the skirt as her chest turns. The tail centers follow a lowered curve that lags the turn more at the tip than at the base. Blinking and the smile are driven in code. `ellen-toon.ts` shades her as the game does (the user's reference picture): one mask map picks which of a body's five materials a pixel is, how much matcap it takes and where the hair shines; each material has its own shadow and half-light colours; the tights mix in their own matcap, skin through the fabric. Both bodies share one program. Her black outline (the user's request; a grey rim stood there first) is found from depth in `createScreen`, just outside her edges, so she isn't drawn again for it. The paper grain is in the sky's shader only, matched to a reference the user gave: 8.6 levels at the top, 2.6 from 60% down, dark specks. The fallback WebPs are clean renders of the look-back pose, without the painted mark or falling drops. If her shading changes, retake every still, the glimpses and `og.jpg`; encode the stills with `cwebp -q 82` and the glimpses with `-q 60`, which keeps them under Vite's 4 KB inline limit. The way to About is one function of `scrolled()`, with no state of its own, so it plays back the same: every frame `ellen.update` and `attachUmbrella` pose the opening first, then the umbrella lifts away and `ellen.shy` moves that pose part of the way into the Shy clip and spins her around (her tail trails, clamped). The mark melts away, and 横顔 (yokogao, a profile) comes up: half behind About's slip of glass on a wide screen, beside her head on a tall one, since the glass looked flat over plain sky (the user's remark; “Re:” stood there first and the user swapped it for this). It is a second `createMark`, drawn from `.pr-rain-word` (`src/styles.css`), an invisible vertical span that `layout` measures and places as About's camera sees it. The same span is the visible text between the stills in minimal motion, blurred by a `text-shadow` rather than a filter. It is placed from `--slip`, the glass's width, so that the glass's right edge crosses it; on a tall screen, from the screen. The glass follows a card the user sent: small, a dashed line, an action row. Its fog stops short of a clear rim. The user had the picture (a clear window onto the scene) and the row with his name and role taken out. The user called a rounded card with a pill button slop, and a strip the height of the screen too big. Don't nest its blurs: a `backdrop-filter` inside an element that has one can't see the page. `lights.ts` holds the soft lights around it (the user's request), for `createLights` and, as `lightsBackground`, for the still. They are added in the pastels squared (`glow`): the milky colours themselves only greyed the sky. They are drawn into a 512 px tall target that the sky's and the word's shaders sample (`farLight`), which costs nothing measurable; blended straight onto the antialiased scene they took 4 ms a frame at 2x. On a tall screen they are at half strength (`tallLight`, and `tall:opacity-50` for the still), which the user asked for and the text there needs. The user tried having her turn the umbrella over and put it down instead, and turned it down. The clip's hand snaps up to her hair in its first 0.25 s, so the clip isn't played from its start: the scroll blends its first key, arms down, into the pose with the hand up (`raise`), and its time runs on from there. Waiting for her to face the visitor first left a dead pause and then a twitch. There is no second scene or model: Ellen's textures twice would be too much for an iPhone. From 1 to 2, `ellen.showcase` moves Shy's pose on into the Showcase clip and spins and leans her, over `ellen.shy` still running underneath. `frameCamera` backs off to fit her tail: its width sets the span on a tall screen. Its word, 腕前, is a third `createMark`, from `.pr-rain-word-skills`. If a section's camera or framing changes, retake its still (`shy.webp`, `showcase.webp`), which `RainOpening` places to match it.
  - `src/assets/ellen-scene.glb`: Ellen Joe's rigged model, the toon maps (the masks are packed from two of the game's maps with `sharp`) and the selected joints from her story idle, the Shy clip (without the legs, skirt and tail) and the Showcase clip, both resampled at 24 Hz with rotations as 16-bit integers, packed by `node scripts/build-ellen.mjs`. The source model, texture and animation packs are not loaded or bundled separately.
- `src/components/skills/index.tsx` (`Skills`): the menu, from `skillGroups`. One markup, two layouts: `beside` (`src/styles.css`, and the same query as a constant in the component) puts the open category's skills on a second pane, which hovering opens; otherwise they unfold inline and only a tap or click does, since the rows move. The pane and its list are placed by the slip from sizes in rem computed in `place`, so keep the row heights there and in the classes in step, and don't position anything between them and the slip. The heading stands outside the glass, on its top edge (the user's request), as wide as the slip: `--title` is `--menu` times 0.386, the font size at which “Skills” is one slip wide, or less on a low screen. The user called a title wider than the slip too big. The section pads by its height, or it would be clipped when the menu is taller than the screen. Opacity goes on each layer of glass, never on `.pr-skill-glass`. Without JavaScript every list is open. Its contrast changes as the soft lights drift, and the tests only see the still: sample it over the live canvas for a while if the fog or the lights change.
- `src/components/logo-mark.tsx` (`LogoMark`): draws a `Logo` from `src/content/logos.ts`.
- `src/components/scene-kit/`: import with `#/components/scene-kit/<file>`.
  - `motion-mode.tsx`: the motion mode, Full or Minimal, a module store read with `useMotionMode()`/`useCalm()` (`useSyncExternalStore`; the server snapshot is Full, so hydration renders Full and then switches). Minimal is the toggle's saved choice (`localStorage` `pr-motion`) if there is one, else `prefers-reduced-motion` or this session's slow-device verdict (`sessionStorage` `pr-motion-slow`). It replaces Motion's `useReducedMotion` everywhere. `MotionMode` (in `__root.tsx`) sets `MotionConfig reducedMotion`, `pr-calm` on `<html>` (which stills the CSS loops) and Lenis's wheel smoothing; `calmScript` sets `pr-calm` before the first paint. `probeFrames` gives no verdict in a hidden tab. Headless browsers can be flagged as slow: seed `pr-motion` to test Full.
  - `screen.ts`: `useStableScreen()` (see "Mobile toolbar"). Call it once, in the page.
  - The old look, for the project, not-found and error pages: `palette.ts`; `scene-svg.tsx` (`SceneSvg`, and `PaperGrain` with the `SceneDefs` it needs, once per page); `rough.tsx` (`Rect`, `Circle`, `Path` with rough edges baked into the path, identical on the server and in the browser; outlines are cached, so don't feed it geometry that changes every render); `cut-box.tsx` (`CutBox`, a rough sheet behind HTML in a `relative isolate` element).
- `src/components/project-page/`: `/projects/<slug>`.
  - `index.tsx` (`ProjectPage`): a stripe-blue header (back link to `/`, the `Polaroid` from `polaroid.tsx`, title, summary, stack, links) ending in the rails, then the READMEs in a reading column on `cloud` (`.readme` in `src/styles.css`, coloured through `--stripe`/`--shade`/`--navy`/`--cloud` set from `palette`). A README that didn't load shows a line linking to it on GitHub.
  - `readme.ts` (`getReadmes`): a GET server function. It fetches each repo's `README.md` from `raw.githubusercontent.com` at `HEAD` (cached at Cloudflare's edge for an hour through `cf.cacheTtl`) and renders it with unified (remark-gfm, raw HTML through rehype-raw, then rehype-sanitize's GitHub schema). After sanitising, relative links point at the repo on GitHub and relative images at its raw files, links open in a new tab, and headings drop one level under the page's h1 (two under each repo's h2 when there are several). None of it reaches the client bundle.
- There is no site nav: the user decided against one (a navy paper-cut pill was built, then removed).
- `src/components/motion-toggle.tsx` (`MotionToggle`): the home page's only fixed control, at the top right: a `role="switch"` button, an umbrella that is open in full motion and furled in reduced motion, which saves Full or Minimal (`chooseMotion`). Hovering or focusing it shows a "Motion: full"/"Motion: reduced" tooltip. When the load's probe turns motion down it shows a note there instead for 8 s, once (`notice`). Its screen-reader description says why motion is down (the slow device or the system setting).
- `src/content/`: the content data files. `experience.ts` and `versions.ts` have no reader until their sections are built.
  - `profile.ts`: `role` ("Software engineer"), the JSON-LD job title and the opening's line.
  - `skills.ts`: `skillGroups` (Languages, Web, Mobile, Servers, Tools), each skill with its logo, and `skills`, every tool's name in the same order (the JSON-LD's `knowsAbout`).
  - `logos.ts`: `logos`, the skills' marks as `Logo` data (path data in a `box`-unit square, 24 unless set; `evenOdd`; `line` for Tabler's outline icons; `gap`/`cut` for layered marks cut apart through a mask, Elysia's fox), drawn by `LogoMark`. Simple Icons (CC0) unless noted; Elysia, Oh My Pi, Hermes and Rex come from pastelrain-lite's `brand-icons.tsx`.
  - `experience.ts`: `experience`, past work in the order it happened, with each company's katakana, role, dates and one line of what was built, all from the résumé.
  - `projects.ts`: `projects`, in display order; add a project by appending an entry with its `slug` (its page's path) and `repos` (the GitHub repos whose READMEs fill its page, in order; a `label` heads each when there are several). The page has no copy of its own: the READMEs replaced the old hand-written descriptions. Screenshots go in `./images/` and are imported, not put in `public/` (which holds only site-wide files: favicons, résumé, robots and sitemap). Slugs are keys and paths, so keep them unique. Give their `<img>`s `fetchPriority="low"`: otherwise React's SSR hoists a `<head>` preload for each, competing with the first paint.
  - `versions.ts`: `versions`, the hosts of the site's other versions. `summer.pastelrain.com` is the old scroll story, kept on the `summer` branch.
  - `contacts.ts`: `contacts`, in display order; `mailto:` links open in place, the rest in a new tab. Each has its icon: path data in a 24×24 box, with Email drawn here (even-odd) and the brand marks from Simple Icons (CC0). `resume` is the résumé's link (`/resume.pdf`) and its download filename.
- Standing requests from the removed scenes: the user had a figure of himself in the art removed after several attempts (anime-traced close-ups, a silhouette, a full paper-cut figure); don't add one back unasked.
- `src/components/halt-scene/`: the not-found and error pages (`NotFoundPage`, `ErrorPage`), one still dusk scene (`Halt`) with no scroll: a Japanese station name board (`StationSign` in `station-sign.tsx`, with its `Sign` type and `platformStop`, the station on its line band) on a platform across the whole width, the sun right of it, a lamp left of it, and the empty track in front, where the heading, a line of text and the actions stand (dark and dim behind them, for contrast). It renders its own `SceneDefs` and `PaperGrain`, since the index route isn't mounted. Not found is the board まいご / Maigo (迷子, lost) with "◂ Back to the start" (`Link` to `/`). The error is うんきゅう / Unkyū (運休, service suspended), with the lamp flickering (`pr-flicker`), "Try again" (`router.invalidate()`, which reloads the matches and resets the boundary) and the way back; the error's message shows only in dev. Only CSS animations, so it works even if the error left the app's JS broken.
- `src/`: `router.tsx`, `styles.css`, and the generated `routeTree.gen.ts`.
- `.agents/skills/motion/`: Motion animation skill docs (best practices, performance audit, CSS spring, transition preview).
- `.omp/mcp.json`: the agent MCP config (the `motion` server at `https://mcp.motion.dev`).
- Generated or ignored; never edit: `dist/`, `.wrangler/`, `.tanstack/`, `node_modules/`.

## Development Commands

```bash
pnpm dev                 # vite dev on http://localhost:3000
pnpm build               # vite build → dist/client + dist/server
pnpm preview             # preview the production build
pnpm run deploy          # build + wrangler deploy
pnpm generate-routes     # tsr generate → src/routeTree.gen.ts
pnpm exec tsc --noEmit   # typecheck (there is no script for it)
pnpm exec oxlint         # lint (= pnpm lint; see the warning below)
pnpm exec oxlint --fix   # = pnpm lint:fix
pnpm format              # oxfmt (writes)
pnpm format:check        # oxfmt --check
```

**Warning:** in the agent shell, the rtk command proxy rewrites `pnpm lint` and `pnpm run lint` to its own lint, which only supports ESLint, so they fail with `Command "eslint" not found`. The scripts themselves are fine. Call `pnpm exec oxlint` directly.

## Code Conventions & Common Patterns

- **Formatting** is done by oxfmt (`.oxfmtrc.json`):
  - No semicolons and single quotes.
  - Imports are sorted automatically.
  - Tailwind classes are sorted, including inside `cn(...)` calls; the stylesheet entry for sorting is `src/styles.css`.
  - Never hand-format against it; run `pnpm format`.
- **Lint** is oxlint (`.oxlintrc.json`):
  - Plugins: eslint, typescript, unicorn, oxc, react, import, jsx-a11y.
  - `correctness` is set to error and `suspicious` to warn.
  - `react/react-in-jsx-scope` is off.
- **TypeScript** (`tsconfig.json`) is strict, with `noUnusedLocals`, `noUnusedParameters`, `noUncheckedSideEffectImports`, and `verbatimModuleSyntax`. Because of `verbatimModuleSyntax`, type-only imports need `import type`.
- **Path aliases:** `#/*` → `./src/*` works in both TypeScript and at runtime through `package.json` `imports`; prefer it. `@/*` is TypeScript-only. Existing code still uses relative imports.
- **Route file pattern:**
  ```tsx
  // src/routes/about.tsx
  import { createFileRoute } from '@tanstack/react-router'

  export const Route = createFileRoute('/about')({ component: About })

  function About() {
    return <main>…</main>
  }
  ```
  - Always export `Route`.
  - The path string must match the file location.
  - Define the component as a local function declaration.
- **Comments** (the user's rule): only where the code can't say why, kept to one short line. No comments that restate the code, no long blocks.
- **Class merging:** use the `cn` package for conditional classes.
- **Fonts** come from `@fontsource` packages imported in `src/styles.css`, mapped to theme tokens:
  - `--font-title` (Shippori Mincho; applied to `h1`–`h6` in `@layer base`) → `font-title`.
  - `--font-sans` (Zen Kaku Gothic New).
  - `--font-mono` (JetBrains Mono Variable).
- **Cloudflare runtime:** `nodejs_compat`, `compatibility_date` 2025-09-02. No bindings or env vars are configured; add them in `wrangler.jsonc`. The worker name `tanstack-start-app` is still the scaffold default.

## Important Files

- `src/router.tsx`: router factory and type registration.
- `src/routes/__root.tsx`: HTML shell, head, devtools.
- `src/routeTree.gen.ts`: **generated; do not edit.** It is regenerated by dev/build or `pnpm generate-routes`, and lint, format, and the VS Code config all ignore it.
- `src/styles.css`: Tailwind entry, theme tokens, fonts.
- `vite.config.ts`, `wrangler.jsonc`, `tsconfig.json`, `tsr.config.json` (`target: react`).
- `.oxfmtrc.json`, `.oxlintrc.json`; `.zed/settings.json` (format-on-save with oxfmt plus `source.fixAll.oxc`).

## Runtime/Tooling Preferences

- **Package manager:** pnpm only (`pnpm-lock.yaml`). `package.json` pins it with `packageManager` (`pnpm@12.23.0`, exact: Workers Builds runs it through Corepack, which rejects ranges) and Node with `engines.node`. Workers Builds ignores `engines.node` and reads Node's version from `.node-version` (26.13.1), so keep the two in step. `pnpm-workspace.yaml` is a single package that only sets `allowBuilds` (esbuild, lightningcss, sharp, workerd).
- **Runtime:** Node for tooling; Cloudflare `workerd` for the server. There is no Bun.
- **Pinned versions:** `@tanstack/react-start` 1.169.4, `@tanstack/react-router` 1.170.46, and the devtools packages are pinned exactly. Upgrade them together.
- **Core versions:** Vite 8, TypeScript 6, Tailwind 4, React 19, Wrangler 4.
- **Formatting and linting tools:** use oxfmt and oxlint; do not add Prettier or ESLint. Zed explicitly disallows Prettier.

## Testing & QA

- `pnpm test` runs the home page's Playwright tests: the opening (phone layout, motion, the turn into About, the model fallback, the umbrella grip) and About (`tests/about.spec.ts`: fit and text contrast at six sizes, its links, the keyboard, a swipe there and back, its event) and Skills (`tests/skills.spec.ts`: every category's fit and contrast at eight sizes, mouse, touch and keyboard, without JavaScript, and the scroll there and back); `tests/page.ts` holds what they share. The contrast is measured on the rendered page, hover colours included; if it fails, raise the tint of `.pr-slip-fog`. They render WebGL in software: on a busy machine the 3D ones can time out. Install Chromium once with `pnpm exec playwright install chromium`. The runner starts its own dev server.
- Before finishing a change, run:
  ```bash
  pnpm exec tsc --noEmit && pnpm exec oxlint && pnpm format:check && pnpm test && pnpm build
  ```
- For UI changes, run `pnpm dev` and check http://localhost:3000.

<!-- intent-skills:start -->

## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:

- Run `pnpm exec intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm exec intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.

Current state: Intent is not installed (`pnpm exec intent list` → `Command "intent" not found`); report this rather than installing it. The local Motion skill lives at `.agents/skills/motion/SKILL.md`.

<!-- intent-skills:end -->
