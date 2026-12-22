![The title "Re:" in a summer sky over a paper-cut seaside railway crossing](src/assets/og.jpg)

<p align="center"><em>Noon by the sea. The road is empty,<br>and the summer is almost over.</em></p>

# pastelrain

The portfolio of Rezaa, a software engineer, drawn in paper-cut scenes of a Japanese seaside town at the end of summer. It opens on a railway crossing: scroll, and a train pulls in and the camera rushes through its window onto the site. Live at [pastelrain.com](https://pastelrain.com).

## The ride

1. **The crossing:** the opening. The signals flash, a local train stops, and the camera goes in through its window.
2. **About:** a short hello in the sky behind the glass, with the résumé.
3. **Toolbox:** the languages and tools, as paper chips under the waves.
4. **Journey:** the work history, as stops on a coastal line.
5. **Work:** the projects, as polaroids and the cars of a train. Each has a page at `/projects/<slug>`, filled from its GitHub README.
6. **Contact:** the last stop, a beach at night with fireworks.

From About on, each section is one screen, and one scroll, swipe or key press plays the transition to the next. Work scrolls sideways through its projects first.

The pinwheel at the top right switches between two motion modes. Full is the ride above. Minimal is an ordinary page that scrolls, with no ride through the window and no transitions. Minimal is the default if the system asks for reduced motion, and on devices too slow for the opening.

## Other versions

- [rezaa.me](https://rezaa.me): the personal site from 2023–2024
- [re.pastelrain.com](https://re.pastelrain.com): [pastelrain-lite](https://github.com/rezaa-cmV6YWE/pastelrain-lite), the portfolio before this one
- [summer.pastelrain.com](https://summer.pastelrain.com): this site as it first was, a story told by scrolling, kept on the `summer` branch

## Stack

- [TanStack Start](https://tanstack.com/start) (React 19, SSR) on Cloudflare Workers
- [Motion](https://motion.dev) for animation and [Lenis](https://lenis.darkroom.engineering) for smooth scrolling
- Tailwind CSS v4
- Scene art is hand-written SVG, with the rough paper edges baked into its geometry. The only images are project screenshots and the social card.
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
| `pnpm lint`              | Lint with oxlint                  |
| `pnpm lint:fix`          | Lint and apply fixes              |
| `pnpm format`            | Format with oxfmt                 |
| `pnpm format:check`      | Check formatting                  |

Run this before you push:

```bash
pnpm exec tsc --noEmit && pnpm lint && pnpm format:check && pnpm build
```

Measure performance with a production build (`pnpm build && pnpm preview`).

## Project layout

```
src/
  routes/                 __root.tsx (document shell), index.tsx (the page), projects.$slug.tsx (a project)
  content/                the data files (below)
  components/
    scene-kit/            shared: palette, SVG stage, rough shapes, cameras, the steps, motion modes
    crossing-scene/       the opening: the railway crossing and the train
    motion-toggle.tsx     the Full / Minimal motion switch at the top right
    about/                the first section, under the train window
    toolbox/              the second section: the tools, under the waves
    journey/              the third section: the work history, as a coastal line
    work/                 the fourth section: the projects, as polaroids and the cars of a train
    contact/              the last section: the contacts and the other versions, on a beach at night
    project-page/         /projects/<slug>: a project and its GitHub README
    halt-scene/           the not-found and error pages
  analytics.ts            Umami: its scripts, events and scroll milestones
  styles.css              Tailwind entry, theme, scene animations
```

Content lives in plain data files:

- Role: `src/content/profile.ts`
- Skills: `src/content/skills.ts`
- Work history: `src/content/experience.ts`
- Projects: `src/content/projects.ts`, with screenshots in `./images/`; each project's page shows the READMEs of the repos it lists
- Contacts: `src/content/contacts.ts`
- Other versions of the site: `src/content/versions.ts`
- Résumé: `public/resume.pdf` (served at `/resume.pdf`; replace the file to update it)

Read `AGENTS.md` before changing the scenes. It covers the architecture and the limits the scenes work within: GPU memory, Safari's filters and the toolbars on phones.

## Commits and releases

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org). A Husky `commit-msg` hook runs commitlint on each commit, and CI lints them again.

CI (`.github/workflows/ci.yml`) runs typecheck, lint, format check and commitlint on pushes to `main` and `dev` and on pull requests. On `main`, semantic-release then bumps the version, writes `CHANGELOG.md` and publishes a GitHub release. It needs a `RELEASE_TOKEN` secret: a repository admin's PAT, since the branch ruleset lets only admins push to `main`.

Cloudflare Workers Builds deploys the site.
