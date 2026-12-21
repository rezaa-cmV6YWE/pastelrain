import { createFileRoute, type MetaDescriptor } from '@tanstack/react-router'
import { useMotionValue, useReducedMotion } from 'motion/react'
import { useRef } from 'react'

import { useMilestone } from '#/analytics'
import { About } from '#/components/about'
import { Contact, pullBack } from '#/components/contact'
import { CrossingScene } from '#/components/crossing-scene'
import { Journey } from '#/components/journey'
import { PaperGrain, SceneDefs } from '#/components/scene-kit/scene-svg'
import { useStableScreen } from '#/components/scene-kit/screen'
import { useSteps } from '#/components/scene-kit/steps'
import { Toolbox } from '#/components/toolbox'
import { Work } from '#/components/work'
import { contacts } from '#/content/contacts'
import { role } from '#/content/profile'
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
    },
    {
      '@type': 'Person',
      '@id': person,
      name: 'Rezaa',
      alternateName: 'Reza Ageng Trihandoko',
      url: `${site}/`,
      jobTitle: role,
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

const sections = 5
// Work to Contact plays the old beach's pull-back from the sun
const between = { 4: pullBack }

function Home() {
  const handoff = useMotionValue(0)
  const step = useMotionValue(0)
  const track = useRef<HTMLDivElement>(null)
  useStableScreen()
  const calm = useReducedMotion() ?? false
  const goTo = useSteps({ track, count: sections, step, handoff, calm, between })
  useMilestone('reach-about', handoff, 1)
  useMilestone('reach-toolbox', step, 1)
  useMilestone('reach-journey', step, 2)
  useMilestone('reach-work', step, 3)
  useMilestone('reach-contact', step, 4)
  return (
    <main>
      <SceneDefs />
      <CrossingScene handoff={handoff} />
      {/* the steps' scroll track; the last screen is `--view-h` so it stays reachable */}
      <div ref={track} aria-hidden className="pointer-events-none mt-[calc(var(--screen)*-1)]">
        {Array.from({ length: sections - 2 }, (_, i) => (
          <div key={i} className="h-(--screen)" />
        ))}
        {/* `/#work` (the project pages' way back) lands on Work's step */}
        <div id="work" className="h-(--screen)" />
        <div className="h-(--view-h)" />
      </div>
      <About handoff={handoff} step={step} goTo={goTo} />
      <Toolbox step={step} />
      <Journey step={step} />
      {/* beneath Work, which sinks away below its sun */}
      <Contact step={step} />
      <Work step={step} goTo={goTo} />
      <PaperGrain />
    </main>
  )
}
