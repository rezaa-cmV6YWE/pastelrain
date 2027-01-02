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

**Craft (the user's decision).** The site itself is the proof: a full-stack developer who sweats the details others skip.

## Operating Context

- Visitors come through links (résumé, LinkedIn, GitHub, X/Twitter, Instagram) on phones and desktops of every grade, including iPhones.
- **A complete redesign is under way** (branch `redesign`), section by section: each is concepted, approved by the user and only then built. The paper-cut seaside design before it is kept on the branch `coast`, and the scroll-driven story before that in its own repo, `summer`. What those taught:
  - visitors won't follow, or even read, text that comes in a scroll-driven sequence;
  - heavy scenes cost devices too much: iPhones crashed in ways desktop browsers didn't show.
- **Direction (decided):** pastel, for the name, on dark pastel blue with a paper grain, with rain as the motif. One memorable character: an anime girl under a clear umbrella, her back to the visitor, lifts it and looks over her shoulder. "Re:" stands huge behind her. From one section to the next, one scroll plays the whole transition with the same model (the user's decision, as on `coast`); the text itself never comes in a sequence. The character is Ellen Joe from _Zenless Zone Zero_.
- **Built so far:** the opening, About, Skills, Projects, Experience and Contact, the footer. The not-found and error pages are in the same rain, without the character: only her umbrella, left behind.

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
- **Analytics:** self-hosted Umami, cookieless, production only, with the events listed in `AGENTS.md`; new sections add their own.
- **Not-found and error pages:** `src/components/halt-scene/`, one screen each, with the top bar and a way back to the start. They never load the character.

## Brand Commitments

- **Name:** pastelrain. The visible mark is "Re:".
- **Voice:** first person, poetic, short and to the point; not melancholy, not formal. It says "software engineer". About is the exception: it states the résumé's summary plainly (the user's request). Facts come only from the résumé (`public/resume.pdf`, built from `../career-ops/cv.md`). The site's own text is English.
- **Standing requests from earlier work:**
  - don't draw Rezaa as a figure in the art;
  - in the old platform scene, don't name his last job on the name board's line band. Whether this still applies after the revamp is unconfirmed.

## Evidence on Hand

- **Story:** the old book's four chapters of first-person prose were removed with the train scene (see git history); 29 skills in five groups, picked from the résumé's, are in `src/content/skills.ts`.
- **Work history:**
  - Doubler Studio, Frontend Developer, Dec 2023 – Dec 2026
  - PT. Arkamaya, Intern, Oct 2019 – Jan 2020
- **Projects (4, each with a screenshot in `src/content/images/`):**
  - pastelrain-lite (website, 2026)
  - performai-api (API, 2026)
  - Elix (mobile app, 2026)
  - rezaa.me (website, 2023–2024)
- **Contacts:** Email, GitHub, LinkedIn, X/Twitter, Instagram.
- **Résumé:** `public/resume.pdf`, linked from the top bar of the home page and from About. Its source, `../career-ops/cv.md`, is kept outside the repo.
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
- In minimal motion the opening, About, Skills, Projects, Experience and Contact are one still picture each, the projects lie still around her, and the page scrolls normally.
- Content drawn into the art has screen-reader text alongside it.
- Contact hit areas are at least WCAG 2.2's 24px.
- Keyboard focus reaches every link.
