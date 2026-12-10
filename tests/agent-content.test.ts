import { describe, expect, it } from 'vitest'

import { portfolioOwner, projects, techStack } from '../src/data'
import {
  buildIndexMarkdown,
  buildJsonLd,
  buildLlmsTxt,
  buildStaticHtml,
  buildRobotsTxt,
  buildSitemapXml,
} from '../vite/agent-content'

describe('agent-facing content', () => {
  it('llms.txt follows the llmstxt.org shape and lists every project', () => {
    const text = buildLlmsTxt()
    expect(text.startsWith(`# ${portfolioOwner.displayName}\n\n> `)).toBe(true)
    expect(text).toContain('\n## Projects\n')
    for (const project of projects) expect(text).toContain(`[${project.name}](${project.href})`)
  })

  it('index.md carries the bio, contact details, projects and tech stack', () => {
    const text = buildIndexMarkdown()
    expect(text).toContain(portfolioOwner.bio)
    expect(text).toContain(portfolioOwner.email)
    expect(text).toContain(`https://cal.com/${portfolioOwner.calLink}`)
    expect(text).toContain(`${portfolioOwner.siteUrl}${portfolioOwner.resumeUrl}`)
    for (const project of projects) expect(text).toContain(project.description)
    for (const tech of techStack) expect(text).toContain(tech.name)
  })

  it('JSON-LD is valid JSON, names the person, and cannot close its script tag', () => {
    const raw = buildJsonLd()
    expect(raw).not.toContain('<')
    const graph = JSON.parse(raw)
    const person = graph['@graph'].find((node: { '@type': string }) => node['@type'] === 'Person')
    expect(person).toMatchObject({ name: portfolioOwner.displayName, jobTitle: portfolioOwner.role })
    expect(person.sameAs).toContain(portfolioOwner.githubUrl)
  })

  it('the static HTML copy escapes markup and links to the Markdown version', () => {
    const html = buildStaticHtml()
    expect(html).toContain(`<h1>${portfolioOwner.displayName}</h1>`)
    expect(html).toContain('href="https://www.wkkny.tech/index.md"')
    expect(html).not.toMatch(/<(?!\/?(main|h[123]|p|ul|li|a)\b)/)
  })

  it('llms.txt tells agents when to use the site', () => {
    expect(buildLlmsTxt()).toContain('## When to use this')
  })

  it('robots.txt allows crawling and points at the sitemap; the sitemap lists the agent files', () => {
    expect(buildRobotsTxt()).toContain(`Sitemap: ${portfolioOwner.siteUrl}/sitemap.xml`)
    expect(buildSitemapXml()).toContain(`<loc>${portfolioOwner.siteUrl}/llms.txt</loc>`)
  })
})
