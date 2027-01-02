![An anime girl under a clear umbrella in pastel rain, looking back over her shoulder beside the word "Re:"](src/assets/og.jpg)

# pastelrain

I'm Rezaa, a software engineer, and this is my portfolio: an anime girl, a clear umbrella and a lot of pastel rain. Scroll, and she takes you through who I am and what I've built.

See it at [pastelrain.com](https://pastelrain.com). If it's too much for your device, the little umbrella at the top right turns the motion down.

## Older versions

- [summer](https://summer.pastelrain.com), a scroll story by the sea ([code](https://github.com/rezaa-cmV6YWE/summer))
- [pastelrain-lite](https://re.pastelrain.com), one glass card in the rain ([code](https://github.com/rezaa-cmV6YWE/pastelrain-lite))
- [rezaa.me](https://rezaa.me), my first one ([code](https://github.com/rezaa-cmV6YWE/me))

## Built with

[TanStack Start](https://tanstack.com/start), [three.js](https://threejs.org), [Motion](https://motion.dev), [Lenis](https://lenis.darkroom.engineering) and Tailwind CSS, on Cloudflare Workers. Analytics are self-hosted [Umami](https://umami.is): no cookies, but it does record some visits for replays and heatmaps.

## Run it

You need Node 26.13.1 or newer and pnpm 12.

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

Before you push:

```bash
pnpm exec tsc --noEmit && pnpm lint && pnpm format:check && pnpm test && pnpm build
```

The tests need Chromium once: `pnpm exec playwright install chromium`. The other scripts are in `package.json`.

## Change it

The text lives in `src/content/`: skills, jobs, projects and contacts. The résumé is `public/resume.pdf`. Each section of the page has its own folder in `src/components/`, and the 3D scene is in `rain-scene/`.

Read [`AGENTS.md`](AGENTS.md) before you touch the scene. It has all the details, including what makes iPhones crash.

Commits follow [Conventional Commits](https://www.conventionalcommits.org). Cloudflare deploys whatever lands on `main`, and features and fixes get a release.

## Credits

The opening features Ellen Joe from _Zenless Zone Zero_. Model source: [Skowt](https://skowt.cc/a/C7sbRpSCm). © All rights reserved by miHoYo. Other properties and any right, title, and interest thereof and therein (intellectual property rights included) not derived from Zenless Zone Zero belong to their respective owners.
