import { createFileRoute, type MetaDescriptor } from '@tanstack/react-router'
import { motionValue, useMotionValue } from 'motion/react'
import { useRef, type CSSProperties } from 'react'

import { useMilestones } from '#/analytics'
import { About } from '#/components/about'
import { Contact, pullBack } from '#/components/contact'
import { CrossingScene, trackScreens } from '#/components/crossing-scene'
import { Journey } from '#/components/journey'
import { MotionToggle } from '#/components/motion-toggle'
import { useFlow } from '#/components/scene-kit/flow'
import { useCalm } from '#/components/scene-kit/motion-mode'
import { PaperGrain, SceneDefs } from '#/components/scene-kit/scene-svg'
import { useStableScreen } from '#/components/scene-kit/screen'
import { useSteps } from '#/components/scene-kit/steps'
import { Toolbox } from '#/components/toolbox'
import { Work } from '#/components/work'
import { WorkList } from '#/components/work/list'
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
// each scene's section in the page flow
const ids = ['crossing', 'about', 'toolbox', 'journey', 'projects-list', 'contact']
// minimal motion: each scene stays at rest in the page flow, whatever the scroll
const rest = Array.from({ length: sections }, (_, i) => motionValue(i))

function Home() {
  const handoff = useMotionValue(0)
  const step = useMotionValue(0)
  const track = useRef<HTMLDivElement>(null)
  const calm = useCalm()
  useStableScreen()
  useFlow({ ids, track, step, handoff })
  const goTo = useSteps({ track, count: sections, step, handoff, between })
  useMilestones(handoff, step)
  return (
    // Safari's scroll anchoring followed the scenes' transforms and moved the page
    <main className="[overflow-anchor:none]">
      <SceneDefs />
      <MotionToggle />
      <CrossingScene handoff={calm ? rest[0] : handoff} />
      {/* the steps' scroll track; the last screen is `--view-h` so it stays reachable */}
      <div
        ref={track}
        aria-hidden
        className="pointer-events-none mt-[calc(var(--screen)*-1)] calm:hidden"
      >
        {Array.from({ length: sections - 1 }, (_, i) => (
          <div key={i} className="h-(--screen)" />
        ))}
        <div className="h-(--view-h)" />
      </div>
      <About handoff={calm ? rest[1] : handoff} step={calm ? rest[0] : step} goTo={goTo} />
      <Toolbox step={calm ? rest[1] : step} />
      <Journey step={calm ? rest[2] : step} />
      {/* `/#work` (the project pages' way back): on Work's step, or in the page flow just above it */}
      <div
        id="work"
        aria-hidden
        className="absolute top-[calc(var(--screen)*var(--at))] calm:static"
        style={{ '--at': trackScreens - 1 + 3 } as CSSProperties}
      />
      {/* CSS shows one of them, so the server's HTML is already as tall as the mode's page */}
      <Work step={step} goTo={goTo} />
      <WorkList />
      <Contact step={calm ? rest[4] : step} />
      <PaperGrain />
    </main>
  )
}
