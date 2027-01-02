import { logos, type Logo } from './logos'

export type Skill = { name: string; logo: Logo }

/** From the résumé; seven at most in a group, or its pane outgrows the menu. */
export const skillGroups: readonly { name: string; skills: readonly Skill[] }[] = [
  {
    name: 'Languages',
    skills: [
      { name: 'TypeScript', logo: logos.typescript },
      { name: 'JavaScript', logo: logos.javascript },
      { name: 'HTML', logo: logos.html },
      { name: 'CSS', logo: logos.css },
      { name: 'SQL', logo: logos.sql },
      { name: 'PHP', logo: logos.php },
    ],
  },
  {
    name: 'Web',
    skills: [
      { name: 'React', logo: logos.react },
      { name: 'Next.js', logo: logos.nextjs },
      { name: 'TanStack', logo: logos.tanstack },
      { name: 'Vite', logo: logos.vite },
      { name: 'Tailwind CSS', logo: logos.tailwind },
      { name: 'Alpine.js', logo: logos.alpine },
      { name: 'Motion', logo: logos.motion },
    ],
  },
  {
    name: 'Mobile',
    skills: [
      { name: 'React Native', logo: logos.reactNative },
      { name: 'Expo', logo: logos.expo },
    ],
  },
  {
    name: 'Servers',
    skills: [
      { name: 'Node.js', logo: logos.nodejs },
      { name: 'Bun', logo: logos.bun },
      { name: 'Hono', logo: logos.hono },
      { name: 'Elysia', logo: logos.elysia },
      { name: 'PostgreSQL', logo: logos.postgresql },
      { name: 'Drizzle ORM', logo: logos.drizzle },
      { name: 'Cloudflare Workers', logo: logos.cloudflareWorkers },
    ],
  },
  {
    name: 'Tools',
    skills: [
      { name: 'Docker', logo: logos.docker },
      { name: 'GitHub Actions', logo: logos.githubActions },
      { name: 'Vitest', logo: logos.vitest },
      { name: 'Playwright', logo: logos.playwright },
      { name: 'Vercel', logo: logos.vercel },
      { name: 'Oh My Pi', logo: logos.ohMyPi },
      { name: 'OpenCode', logo: logos.opencode },
    ],
  },
]

export const skills = skillGroups.flatMap((g) => g.skills.map((s) => s.name))
