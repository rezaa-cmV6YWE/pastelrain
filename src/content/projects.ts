/*
 * The projects, in display order; add one by appending an entry.
 *
 * Screenshots go in `./images/` and are imported so Vite fingerprints them
 * (`public/` is only for files that need a fixed root URL):
 *   import shot from './images/x.webp'
 */

import cosmicBunny from './images/cosmic-bunny.webp'
import elix from './images/elix.webp'
import maimaiCharting from './images/maimai-charting.webp'
import me from './images/me.webp'
import pastelrainLite from './images/pastelrain-lite.webp'
import performaiApi from './images/performai-api.webp'
import summer from './images/summer.webp'

export type Project = {
  title: string
  /** at the card's foot, e.g. 'Web app' */
  kind: string
  year: string
  /** one or two lines, under the title */
  summary: string
  /** where it is live, if it is; the card opens this, or else its repo */
  site?: string
  /** the GitHub repo, as `owner/name` */
  repo: string
  /** a 16:9 screenshot */
  image: string
}

export const projects: readonly Project[] = [
  {
    title: 'summer',
    kind: 'Website',
    year: '2026',
    summary: 'This site as it first was: the end of a summer by the sea, told in paper-cut scenes.',
    site: 'https://summer.pastelrain.com',
    repo: 'rezaa-cmV6YWE/summer',
    image: summer,
  },
  {
    title: 'pastelrain-lite',
    kind: 'Website',
    year: '2026',
    summary: 'The portfolio before this one: pastel rain falling over a single glass card.',
    site: 'https://re.pastelrain.com',
    repo: 'rezaa-cmV6YWE/pastelrain-lite',
    image: pastelrainLite,
  },
  {
    title: 'performai-api',
    kind: 'API',
    year: '2026',
    summary: 'Scores and ratings from maimai DX and CHUNITHM, as an API their own sites never had.',
    repo: 'rezaa-cmV6YWE/performai-api',
    image: performaiApi,
  },
  {
    title: 'Elix',
    kind: 'Mobile app',
    year: '2026',
    summary:
      'Turns your days into an RPG: quests, XP, gold, guilds, and an AI that asks for proof.',
    repo: 'rezaa-cmV6YWE/elix-mobile',
    image: elix,
  },
  {
    title: 'maimai-charting',
    kind: 'Agent skill',
    year: '2026',
    summary:
      'Teaches an AI agent to chart songs for maimai DX, and checks that hands can play them.',
    repo: 'rezaa-cmV6YWE/maimai-charting',
    image: maimaiCharting,
  },
  {
    title: 'Cosmic Bunny',
    kind: 'Web app',
    year: '2024–2025',
    summary:
      'A game shop inspired by Steam, built in a team, from the checkout to the admin’s dashboard.',
    site: 'https://cosmic-bunny.rezaa.me',
    repo: 'rezaa-cmV6YWE/cosmic-bunny',
    image: cosmicBunny,
  },
  {
    title: 'rezaa.me',
    kind: 'Website',
    year: '2023–2024',
    summary: 'My first portfolio, with a terminal you could type into.',
    site: 'https://rezaa.me',
    repo: 'rezaa-cmV6YWE/me',
    image: me,
  },
]
