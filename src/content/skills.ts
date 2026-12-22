import { logos, type Logo } from './logos'

export type Skill = { name: string; logo: Logo }

export const skillGroups: readonly { name: string; skills: readonly Skill[] }[] = [
  {
    name: 'Languages',
    skills: [
      { name: 'TypeScript', logo: logos.typescript },
      { name: 'JavaScript', logo: logos.javascript },
    ],
  },
  {
    name: 'Web',
    skills: [
      { name: 'React', logo: logos.react },
      { name: 'Next.js', logo: logos.nextjs },
      { name: 'TanStack Start', logo: logos.tanstack },
      { name: 'TanStack Router', logo: logos.tanstack },
      { name: 'TanStack Query', logo: logos.tanstackQuery },
      { name: 'Tailwind CSS', logo: logos.tailwind },
      { name: 'Motion', logo: logos.motion },
    ],
  },
  { name: 'Mobile', skills: [{ name: 'React Native', logo: logos.reactNative }] },
  {
    name: 'Servers',
    skills: [
      { name: 'Bun', logo: logos.bun },
      { name: 'Hono', logo: logos.hono },
      { name: 'Elysia', logo: logos.elysia },
      { name: 'PostgreSQL', logo: logos.postgresql },
      { name: 'Cloudflare Workers', logo: logos.cloudflareWorkers },
      { name: 'Vercel', logo: logos.vercel },
      { name: 'Neon', logo: logos.neon },
    ],
  },
  {
    name: 'Tools',
    skills: [
      { name: 'Zed', logo: logos.zed },
      { name: 'Oh My Pi', logo: logos.ohMyPi },
      { name: 'Hermes', logo: logos.hermes },
      { name: 'Bruno', logo: logos.bruno },
      { name: 'Rex', logo: logos.rex },
    ],
  },
]

export const skills = skillGroups.flatMap((g) => g.skills.map((s) => s.name))
