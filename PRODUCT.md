# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Recruiters and hiring managers** deciding whether to interview Rezaa. They arrive from a résumé, LinkedIn or a social profile, often on a phone, and give the site a short look.
- **Engineers and leads on a hiring team** checking how well he builds. They look at the projects and the stack, and at the quality of the site itself.
- **Other developers and designers** who visit for the experience.

## Product Purpose

pastelrain (pastelrain.com) is Rezaa's personal portfolio. It says who he is, what he uses, where he has worked and what he has built, and it offers his résumé and his contacts.

Success means a visitor downloads the résumé or gets in touch, and that leads to a **full-stack developer** role. He works at the front of the web, and also on mobile and on servers. The site already reports the events that count (Umami: `resume`, `contact`, `project-link`, `project-more`).

## Positioning

**Open decision.** The user has not yet picked what sets this portfolio apart from another developer's. The two candidates raised:

- the site itself is the proof: a full-stack developer who sweats the frontend details others skip;
- breadth: one person who ships a website, a mobile app (Elix) and an API (performai-api) end to end.

## Operating Context

- Visitors come through links (résumé, LinkedIn, GitHub, X, Instagram, Discord) on phones and desktops of every grade, including iPhones.
- **A revamp is under way.** The site was a scroll-driven story: four pinned scenes (railway crossing → train → platform → beach), with the content inside them (a book, station signs, a phone feed). The user is replacing it with a normal website: content you can navigate to, not a story you have to scroll through. The user's reasons:
  - visitors won't follow, or even read, text that comes in a scroll-driven sequence;
  - the story costs devices too much. The history in `AGENTS.md` shows what it took: GPU tile-memory budgets, Safari filter workarounds, iPhone 15 crashes in the rushes.
- **Revamp direction (decided):** the crossing scene stays as the opening, unchanged, and its rush through the train window lands on the first section. Below it, one-column sections on full-width colour bands of the coast, each topped by a paper-cut skyline in the crossing's drawing style: About (sky) → Toolbox (deep sea) → Journey (sea wall, railway) → Work → Contact. Work broke the stacking (the user found the bands crowded): it is its own flat stripe-blue scene with the projects as polaroids riding a track past the crossing's signal, shaped with impeccable. The page stays blue-dominant, with red accents: the user found a grass band jarring after the blue opening. No site nav (the user's decision). One page plus a route per project (`/projects/<slug>`). Sections are concepted, approved and built one at a time; built: About, Toolbox, Journey, Work, Contact and the project pages, which show each repo's README. Contact is the old story's night beach, reshaped (the user turned down a navy headland with a lighthouse): it enters as the old beach did, the camera pulling back from the setting sun as night falls (Work sinks away below the sun first), fireworks go off over the sea once it lands, and the contacts sit centred in the sky, the email first, the profiles as icons.
- **Sections as steps (the user's design):** each section is one screen with its content centred. One scroll, swipe or key press plays a transition to the next instead of scrolling the page; going back plays it in reverse. The next section's sheet rises from below with its skyline rolling in (back layers first) and stops a strip short of the top, so the last band's colour stays above it. Work scrolls sideways inside (free, settling on a project), with the transitions only at its ends.

## Capabilities and Constraints

- **Stack (kept for the revamp):** TanStack Start (React 19, SSR) on Cloudflare Workers, Motion, Lenis, Tailwind CSS v4, pnpm, oxfmt and oxlint. See `AGENTS.md` for versions and conventions.
- **Content lives in data files** and must keep flowing from them:
  - skills: `src/content/skills.ts`
  - work history: `src/content/experience.ts`
  - projects: `src/content/projects.ts`, screenshots in `src/content/images/`
  - contacts and résumé link: `src/content/contacts.ts`
  - the role he presents: `src/content/profile.ts` ("Software engineer")
- **Fixed URLs:** the résumé stays at `/resume.pdf`. The site's origin is `https://pastelrain.com`, used for the canonical link, social cards and the sitemap.
- **SEO:** a Person/ProfilePage JSON-LD built from the data files. The job title comes from the latest role, with no employer while he is between jobs. Social card: `src/assets/og.jpg`.
- **Title:** "Software engineer" (web, mobile and servers), from `role` in `src/content/profile.ts`; the JSON-LD job title uses it too. His last job's title ("Frontend Developer") stays in the work history.
- **Analytics:** self-hosted Umami, cookieless, production only, with the click and milestone events listed in `AGENTS.md`. The story's milestones were replaced by `reach-about` (the rush landing); new sections add their own.
- **Not-found and error pages** exist (`src/components/halt-scene/`).

## Brand Commitments

- **Name:** pastelrain. The visible mark is "Re:".
- **Voice:** first person, poetic, short and to the point; not melancholy, not formal. It says "software engineer". Facts come only from the résumé (`../resume/resume.tex`). For example, About's heading: "Hi, I’m Rezaa. I shape ideas into software that answers." The site's own text is English; Japanese appears as station names and kana.
- **World (kept):** a Japanese seaside town at the end of summer. The platform is named ゆうなぎ / Yunagi (夕凪, the evening calm at the sea).
- **Binding visual constraint from the user:** the revamp keeps a paper-cut style and animation. The specifics are for the visual direction to decide.
- **Standing requests from earlier work:**
  - don't draw Rezaa as a figure in the art;
  - in the old platform scene, don't name his last job on the name board's line band. Whether this still applies after the revamp is unconfirmed.

## Evidence on Hand

- **Story:** the old book's four chapters of first-person prose were removed with the train scene (see git history); 22 skills in five groups are in `src/content/skills.ts`.
- **Work history:**
  - Doubler Studio, Frontend Developer, Dec 2023 – Dec 2026
  - PT. Arkamaya, Intern, Oct 2019 – Jan 2020
- **Projects (4, each with a screenshot in `src/content/images/`):**
  - pastelrain-lite (website, 2026)
  - performai-api (API, 2026)
  - Elix (mobile app, 2026)
  - rezaa.me (website, 2023–2024)
- **Contacts:** Email, GitHub, LinkedIn, X, Instagram, Discord.
- **Résumé:** `public/resume.pdf`. Its LaTeX source is kept outside the repo.
- **Absent, never fabricate:** testimonials, client or employer quotes, metrics, awards, press, and freelance or availability claims.

## Product Principles

1. **The content must actually get read.** Anyone can reach who he is, his work and his projects directly, without sitting through a sequence first.
2. **Light on the device.** Motion and texture never cost a crash, a stall or a hot phone. A mid-range phone is the bar, not a desktop GPU.
3. **The résumé and contacts are always close.** Hiring is the goal, so the next step never hides at the end of an experience.
4. **Craft lives in the details.** The quality of the site is part of the pitch: it holds on a small phone and is ready before you blink.
5. **Quiet over loud.** The first-person, understated voice carries the personality; it doesn't oversell.

## Accessibility & Inclusion

No formal standard has been confirmed. From the current code, keep these:

- `prefers-reduced-motion` is honoured: smooth scrolling and the big moves turn off.
- A Motion switch at the top right of the home page turns the same minimal motion on or off by choice, and a load that can't play the opening smoothly turns it on by itself, saying so once.
- In minimal motion the home page is an ordinary page: the scenes are stacked and scroll natively, with no transitions between them, and every project is listed.
- Content drawn into the art has screen-reader text alongside it.
- Contact hit areas are at least WCAG 2.2's 24px.
- Keyboard focus reaches every link.
