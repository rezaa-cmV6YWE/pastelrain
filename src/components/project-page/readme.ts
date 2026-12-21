import { createServerFn } from '@tanstack/react-start'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
import rehypeStringify from 'rehype-stringify'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import { visit } from 'unist-util-visit'

import { projects } from '#/content/projects'

export type Readme = { label: string; repo: string; html: string | null }

type HtmlNode = { type: string; tagName?: string; properties?: Record<string, unknown> }

const absolute = /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i

/** Points relative links and images at the repo, opens links in a new tab, demotes headings by `demote`. */
function fromRepo(repo: string, demote: number) {
  const files = `https://github.com/${repo}/blob/HEAD/`
  const raw = `https://raw.githubusercontent.com/${repo}/HEAD/`
  return () => (tree: HtmlNode) => {
    visit(tree, 'element', (node: HtmlNode) => {
      const props = node.properties ?? {}
      for (const [name, base] of [
        ['src', raw],
        ['href', files],
      ] as const) {
        const value = props[name]
        if (typeof value === 'string' && value && !absolute.test(value)) {
          props[name] = new URL(value.replace(/^\/+/, ''), base).href
        }
      }
      if (node.tagName === 'a' && typeof props.href === 'string' && props.href.startsWith('http')) {
        props.target = '_blank'
        props.rel = ['noreferrer']
      }
      const level = /^h([1-6])$/.exec(node.tagName ?? '')
      if (level) node.tagName = `h${Math.min(6, Number(level[1]) + demote)}`
    })
  }
}

async function render(repo: string, demote: number) {
  // `cf.cacheTtl` keeps each README at Cloudflare's edge for an hour
  const res = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/README.md`, {
    cf: { cacheTtl: 3600, cacheEverything: true },
  } as RequestInit)
  if (!res.ok) return null
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSanitize)
    .use(fromRepo(repo, demote))
    .use(rehypeStringify)
    .process(await res.text())
  return String(file)
}

/** The project's READMEs as sanitised HTML; `html` is null when GitHub didn't answer. */
export const getReadmes = createServerFn({ method: 'GET' })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }): Promise<Readme[]> => {
    const project = projects.find((p) => p.slug === slug)
    if (!project) return []
    // under the page's h1, and under each repo's own h2 when there are several
    const demote = project.repos.length > 1 ? 2 : 1
    return Promise.all(
      project.repos.map(async ({ label, repo }) => ({
        label,
        repo,
        html: await render(repo, demote).catch(() => null),
      })),
    )
  })
