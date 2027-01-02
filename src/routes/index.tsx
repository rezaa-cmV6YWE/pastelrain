import { createFileRoute, type MetaDescriptor } from '@tanstack/react-router'

import { About } from '#/components/about'
import { Contact } from '#/components/contact'
import { Experience } from '#/components/experience'
import { Projects } from '#/components/projects'
import { RainOpening } from '#/components/rain-scene'
import { useStableScreen } from '#/components/scene-kit/screen'
import { Skills } from '#/components/skills'
import { contacts } from '#/content/contacts'
import { fullName, role } from '#/content/profile'
import { projects } from '#/content/projects'
import { skills } from '#/content/skills'

import { description, image, site, title } from './__root'

const person = `${site}/#person`
const website = `${site}/#website`
const profile = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': website,
      url: `${site}/`,
      name: 'pastelrain',
      inLanguage: 'en',
      author: { '@id': person },
    },
    {
      '@type': 'ProfilePage',
      '@id': `${site}/#profile`,
      url: `${site}/`,
      name: title,
      description,
      inLanguage: 'en',
      isPartOf: { '@id': website },
      mainEntity: { '@id': person },
      primaryImageOfPage: { '@type': 'ImageObject', url: image, width: 1200, height: 630 },
      // `site` is the page to visit; a project that isn't live has only its repo
      hasPart: projects.map(({ title: name, summary, site: live, repo }) => ({
        '@type': 'SoftwareSourceCode',
        name,
        description: summary,
        codeRepository: `https://github.com/${repo}`,
        url: live ?? `https://github.com/${repo}`,
        author: { '@id': person },
      })),
    },
    {
      '@type': 'Person',
      '@id': person,
      name: fullName,
      alternateName: 'Rezaa',
      url: `${site}/`,
      jobTitle: role,
      description,
      address: { '@type': 'PostalAddress', addressCountry: 'ID' },
      email: 'mailto:rezaa@pastelrain.com',
      sameAs: contacts.filter((c) => c.href.startsWith('https://')).map((c) => c.href),
      knowsAbout: skills,
    },
  ],
}

// typed as <meta> props, but HeadContent renders it as a JSON-LD <script>
const ldJson: MetaDescriptor = { 'script:ld+json': profile }

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [ldJson as React.JSX.IntrinsicElements['meta']],
    links: [{ rel: 'canonical', href: `${site}/` }],
  }),
  component: Home,
})

function Home() {
  useStableScreen()
  return (
    <main className="relative">
      <RainOpening>
        <About />
        <Skills />
        <Projects />
        <Experience />
        <Contact />
      </RainOpening>
    </main>
  )
}
