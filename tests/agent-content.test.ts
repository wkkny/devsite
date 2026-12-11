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
    expect(person.alternateName).toEqual(['Kenny', 'wkkny'])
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

  it('JSON-LD links the website, profile, person and projects into one graph', () => {
    const graph = JSON.parse(buildJsonLd('2026-01-02'))['@graph']
    const byType = (type: string) => graph.filter((node: { '@type': string }) => node['@type'] === type)
    const [person] = byType('Person')
    const [profile] = byType('ProfilePage')
    expect(byType('WebSite')).toHaveLength(1)
    expect(profile).toMatchObject({ dateModified: '2026-01-02', about: { '@id': person['@id'] } })
    expect(person.address.addressCountry).toBe(portfolioOwner.countryCode)
    expect(byType('SoftwareSourceCode')).toHaveLength(projects.length)
    for (const code of byType('SoftwareSourceCode')) expect(code.author).toEqual({ '@id': person['@id'] })
  })

  it('states who the owner is in the third person, with the country', () => {
    expect(buildIndexMarkdown()).toContain(`is a software engineer based in ${portfolioOwner.location}, ${portfolioOwner.country}`)
  })

  it('robots.txt names AI crawlers and keeps /api/ closed to them; the sitemap has lastmod dates', () => {
    const robots = buildRobotsTxt()
    expect(robots).toContain('User-agent: GPTBot\nAllow: /\nDisallow: /api/')
    expect(robots).toContain('User-agent: ClaudeBot')
    expect(buildSitemapXml('2026-01-02')).toContain('<lastmod>2026-01-02</lastmod>')
  })
})
