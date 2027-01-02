![An anime girl under a clear umbrella in pastel rain, looking back over her shoulder beside the word "Re:"](src/assets/og.jpg)

# pastelrain

The portfolio of Rezaa, a software engineer. A girl stands in pastel rain under a clear umbrella; wait a moment, and she looks back. Live at [pastelrain.com](https://pastelrain.com).

This design is being built section by section. So far it has the opening, About, Skills, Projects, Experience and, as the footer, Contact.

The opening starts behind a fogged, rain-wet window that clears as the scene loads. When it is ready the last of the blur goes and “Re:” moves into place. If loading fails, takes more than twelve seconds, or you choose “Continue to site”, the rendered still stays until you enable full motion. One scroll, swipe or key press then plays the way to About: the rain stops, the umbrella floats out of her hand, and she turns around beside the text. The next one plays on to Skills: she turns her side to you, her tail sweeping in front, beside a menu of categories that open when you point at or tap them. Another plays on to Projects: she stands in the middle, thinking, while the projects circle her on cards of glass. They stop when you move the mouse over them, turn when you drag them, and open the project's site or its GitHub repo when you click one. The one after plays on to Experience: the rain comes back, the umbrella comes down into her hand and she walks off under it, leaving footprints, between two cards that open onto what he did at each job when you point at or tap them. The last one plays on to Contact: the lights go out and she stops and waits, close up, over “Say hi”, which starts an email, and the other links. Scrolling back up plays it all in reverse. The umbrella at the top right switches between full and reduced motion. Reduced motion scrolls normally between six stills, the first and the last two with a gentle drizzle, without downloading the 3D model.

## Other versions

- [rezaa.me](https://rezaa.me): the personal site from 2023–2024
- [re.pastelrain.com](https://re.pastelrain.com): [pastelrain-lite](https://github.com/rezaa-cmV6YWE/pastelrain-lite), the portfolio before this one
- [summer.pastelrain.com](https://summer.pastelrain.com): [summer](https://github.com/rezaa-cmV6YWE/summer), this site as it first was, a story told by scrolling
- the paper-cut seaside town after it, still at [pastelrain.com](https://pastelrain.com) until this design replaces it

## Stack

- [TanStack Start](https://tanstack.com/start) (React 19, SSR) on Cloudflare Workers
- [three.js](https://threejs.org) for the opening, [Motion](https://motion.dev) for animation and [Lenis](https://lenis.darkroom.engineering) for smooth scrolling
- Tailwind CSS v4
- [Umami](https://umami.is), self-hosted, for analytics, session replays and heatmaps, cookieless and only in production

## Getting started

Requirements: Node ≥ 26.13.1 (see `.node-version`) and pnpm 12 (pinned in `package.json`; Corepack picks it up).

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

## Scripts

| Command                  | What it does                      |
| ------------------------ | --------------------------------- |
| `pnpm dev`               | Dev server on port 3000           |
| `pnpm build`             | Production build into `dist/`     |
| `pnpm preview`           | Serve the production build        |
| `pnpm run deploy`        | Build and `wrangler deploy`       |
| `pnpm generate-routes`   | Regenerate `src/routeTree.gen.ts` |
| `pnpm exec tsc --noEmit` | Typecheck                         |
| `pnpm test`              | Test the home page in Chromium    |
| `pnpm lint`              | Lint with oxlint                  |
| `pnpm lint:fix`          | Lint and apply fixes              |
| `pnpm format`            | Format with oxfmt                 |
| `pnpm format:check`      | Check formatting                  |

Install Chromium once with `pnpm exec playwright install chromium`, then run `pnpm test`. The tests start their own local server.

Run this before you push:

```bash
pnpm exec tsc --noEmit && pnpm lint && pnpm format:check && pnpm test && pnpm build
```

Measure performance with a production build (`pnpm build && pnpm preview`).

`node scripts/build-ellen.mjs` rebuilds the opening's `ellen-scene.glb` from `ellen.glb`, `ellen-toon.glb`, `ellen-anim.glb`, and `ellen-anim-more.glb` in `src/assets/`. It packs only the toon maps, the hand poses, and the joints of the story idle, the Shy, Showcase, Thinking, Walk and AFK animations the scene uses.

## Project layout

```
src/
  routes/                 __root.tsx (document shell), index.tsx (the page)
  content/                the data files (below)
  components/
    rain-scene/           the opening: the girl, her umbrella, the rain, the turns into About, Skills, Projects, Experience and Contact, and the pastel palette
    about/                the About text on its slip of glass
    skills/               the Skills menu on its slip of glass
    projects/             the projects' cards and how their ring turns
    experience/           the jobs on their slips of glass
    contact/              the footer: “Say hi”, the links and the small print
    logo-mark.tsx         a skill's logo
    top-bar.tsx           the résumé and the motion switch at the top right
    motion-toggle.tsx     the motion switch
    halt-scene/           the not-found and error pages: her umbrella left in the rain
    scene-kit/            motion modes and stable screen heights
  analytics.ts            Umami: its scripts and events
  styles.css              Tailwind entry, theme, scene animations
```

Content lives in plain data files:

- Role: `src/content/profile.ts`
- Skills: `src/content/skills.ts`
- Work history: `src/content/experience.ts`
- Projects: `src/content/projects.ts`, with screenshots in `./images/`
- Contacts: `src/content/contacts.ts`
- Résumé: `public/resume.pdf` (served at `/resume.pdf`; replace the file to update it)

`public/_redirects` sends the previous design's project pages to the home page, and `public/_headers` sets how long browsers keep the built assets.

Read `AGENTS.md` before changing the scene. It covers the architecture and the limits it works within: GPU memory, shader compiling and the toolbars on phones.

## Credits

The opening features Ellen Joe from _Zenless Zone Zero_. Model source: [Skowt](https://skowt.cc/a/C7sbRpSCm). © All rights reserved by miHoYo. Other properties and any right, title, and interest thereof and therein (intellectual property rights included) not derived from Zenless Zone Zero belong to their respective owners.

## Commits and releases

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org). A Husky `commit-msg` hook runs commitlint on each commit, and CI lints them again.

CI (`.github/workflows/ci.yml`) runs typecheck, lint, format check and commitlint on pushes to `main` and `dev` and on pull requests. On `main`, semantic-release then bumps the version, writes `CHANGELOG.md` and publishes a GitHub release. It needs a `RELEASE_TOKEN` secret: a repository admin's PAT, since the branch ruleset lets only admins push to `main`.

Cloudflare Workers Builds deploys the site.
