/*
 * The projects, in display order; add one by appending an entry.
 *
 * Screenshots go in `./images/` and are imported so Vite fingerprints them
 * (`public/` is only for files that need a fixed root URL):
 *   import shot from './images/x.webp'
 *   image: { src: shot, alt: '…' }
 */

import elix from './images/elix.webp'
import me from './images/me.webp'
import pastelrainLite from './images/pastelrain-lite.webp'
import performaiApi from './images/performai-api.webp'

export type ProjectLink = { label: string; href: string }

/** A GitHub repo whose README fills the project page; `label` heads it when there are several. */
export type ProjectRepo = { label: string; repo: string }

export type Project = {
  slug: string
  /** the card's and the project page's heading */
  title: string
  /** the tag with the year, e.g. 'Web app' */
  kind: string
  year: string
  /** one or two lines, under the title */
  summary: string
  /** chips */
  stack: readonly string[]
  /** buttons; they open in a new tab */
  links: readonly ProjectLink[]
  repos: readonly ProjectRepo[]
  /** an optional screenshot */
  image?: { src: string; alt: string }
}

export const projects: readonly Project[] = [
  {
    slug: 'pastelrain-lite',
    title: 'pastelrain-lite',
    kind: 'Website',
    year: '2026',
    summary: 'The portfolio before this one: pastel rain falling over a single glass card.',
    stack: ['TanStack Start', 'React', 'Tailwind CSS', 'Motion', 'Cloudflare Workers'],
    links: [
      { label: 'Visit', href: 'https://re.pastelrain.com' },
      { label: 'Code', href: 'https://github.com/rezaa-cmV6YWE/pastelrain-lite' },
    ],
    repos: [{ label: 'pastelrain-lite', repo: 'rezaa-cmV6YWE/pastelrain-lite' }],
    image: {
      src: pastelrainLite,
      alt: 'The pastelrain-lite home page: the title パステルレイン under falling pastel raindrops.',
    },
  },
  {
    slug: 'performai-api',
    title: 'performai-api',
    kind: 'API',
    year: '2026',
    summary: 'Scores and ratings from maimai DX and CHUNITHM, as an API their own sites never had.',
    stack: ['Bun', 'Elysia', 'TypeScript', 'Zod', 'Cheerio'],
    links: [{ label: 'Code', href: 'https://github.com/rezaa-cmV6YWE/performai-api' }],
    repos: [{ label: 'performai-api', repo: 'rezaa-cmV6YWE/performai-api' }],
    image: {
      src: performaiApi,
      alt: 'A frame from the performai-api promo video: a large pink 50, for maimai’s Best 50, on a dark background.',
    },
  },
  {
    slug: 'elix',
    title: 'Elix',
    kind: 'Mobile app',
    year: '2026',
    summary: 'A self-management app that turns your days into an RPG: quests, XP, gold and guilds.',
    stack: ['React Native', 'Expo', 'Bun', 'Hono', 'Drizzle', 'PostgreSQL'],
    links: [
      { label: 'App code', href: 'https://github.com/rezaa-cmV6YWE/elix-mobile' },
      { label: 'Server code', href: 'https://github.com/rezaa-cmV6YWE/elix-server' },
    ],
    repos: [
      { label: 'The app', repo: 'rezaa-cmV6YWE/elix-mobile' },
      { label: 'The server', repo: 'rezaa-cmV6YWE/elix-server' },
    ],
    image: {
      src: elix,
      alt: 'Two Elix screens: the quest list with XP and gold rewards, and a guild page with chat, leaderboard and members.',
    },
  },
  {
    slug: 'rezaa-me',
    title: 'rezaa.me',
    kind: 'Website',
    year: '2023–2024',
    summary: 'My first portfolio, with a terminal you could type into.',
    stack: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Framer Motion', 'Three.js', 'Strapi'],
    links: [
      { label: 'Visit', href: 'https://rezaa.me' },
      { label: 'Code', href: 'https://github.com/rezaa-cmV6YWE/me' },
    ],
    repos: [{ label: 'rezaa.me', repo: 'rezaa-cmV6YWE/me' }],
    image: {
      src: me,
      alt: 'The rezaa.me home page: “Hello, I’m rezaa.” in large white letters over a dark teal glow, above a terminal window.',
    },
  },
]
