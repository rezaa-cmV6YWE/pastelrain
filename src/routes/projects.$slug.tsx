import { createFileRoute, notFound } from '@tanstack/react-router'

import { ProjectPage } from '#/components/project-page'
import { getReadmes } from '#/components/project-page/readme'
import { projects } from '#/content/projects'

import { site } from './__root'

export const Route = createFileRoute('/projects/$slug')({
  loader: async ({ params }) => {
    const project = projects.find((p) => p.slug === params.slug)
    if (!project) throw notFound()
    return { project, readmes: await getReadmes({ data: project.slug }) }
  },
  head: ({ loaderData }) => {
    // an unknown slug: the root only knows the global not-found
    if (!loaderData) {
      return { meta: [{ title: 'Not on this line · Re:' }, { name: 'robots', content: 'noindex' }] }
    }
    const { project } = loaderData
    const url = `${site}/projects/${project.slug}`
    const title = `${project.title} · Rezaa · Re:`
    return {
      meta: [
        { title },
        { name: 'description', content: project.summary },
        { property: 'og:url', content: url },
        { property: 'og:title', content: title },
        { property: 'og:description', content: project.summary },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: project.summary },
      ],
      links: [{ rel: 'canonical', href: url }],
    }
  },
  component: Project,
})

function Project() {
  const { project, readmes } = Route.useLoaderData()
  return <ProjectPage project={project} readmes={readmes} />
}
