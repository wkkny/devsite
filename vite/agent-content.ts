import { portfolioOwner, projects, techStack } from '../src/data.ts'

// Everything an agent needs from the site, built from src/data.ts so it can't drift from the page.

const owner = portfolioOwner
const url = (path = '/') => new URL(path, owner.siteUrl).href
const bookingUrl = `https://cal.com/${owner.calLink}`

const summary = `${owner.role} in ${owner.location}.`

const contacts = [
  { label: 'Email', href: `mailto:${owner.email}`, text: owner.email },
  { label: 'Book a call', href: bookingUrl, text: bookingUrl },
  { label: 'GitHub', href: owner.githubUrl, text: owner.githubUrl },
  { label: 'LinkedIn', href: owner.linkedinUrl, text: owner.linkedinUrl },
  { label: 'X', href: owner.xUrl, text: owner.xUrl },
] as const

const resume = { href: url(owner.resumeUrl), text: 'Résumé (PDF)' }

/** The index of the site, in the llms.txt format (https://llmstxt.org). */
export function buildLlmsTxt() {
  return `# ${owner.displayName}

> ${summary} ${owner.bio}

This is the personal portfolio of ${owner.displayName}. The page is a React app; everything it says is repeated here and in the Markdown version, so no JavaScript is needed to read it.

## When to use this

- To answer questions about ${owner.displayName}: background, skills, projects and where to find ${owner.displayName}'s work. Read [the Markdown page](${url('/index.md')}) first; it has everything.
- To contact ${owner.displayName} about a software engineering internship or other work: email ${owner.email}, or book a call at ${bookingUrl}.
- To check a project's source or recent activity, follow the repository links under Projects and the [GitHub profile](${owner.githubUrl}).
- Requests with \`Accept: text/markdown\` to ${url('/')} return the Markdown page directly.

## About

- [Portfolio as Markdown](${url('/index.md')}): Bio, projects, tech stack and every way to get in touch, on one page.
- [Portfolio website](${url('/')}): The interactive version.
- [${resume.text}](${resume.href}): The résumé as a PDF.

## Projects

${projects.map((project) => `- [${project.name}](${project.href}): ${project.description} Built with ${project.stack.join(', ')}.`).join('\n')}

## Contact

${contacts.map((contact) => `- [${contact.label}](${contact.href})`).join('\n')}
`
}

/** The whole page as Markdown, served at /index.md and for requests that accept text/markdown. */
export function buildIndexMarkdown() {
  return `# ${owner.displayName}

${owner.role} · ${owner.location}

${owner.bio}

## Contact

${contacts.map((contact) => `- ${contact.label}: [${contact.text}](${contact.href})`).join('\n')}
- [${resume.text}](${resume.href})

## Projects

${projects
  .map(
    (project) => `### [${project.name}](${project.href})

${project.description}

Stack: ${project.stack.join(', ')}`,
  )
  .join('\n\n')}

## Tech stack

${techStack.map((tech) => `- [${tech.name}](${tech.href})`).join('\n')}

## GitHub activity

Public contribution history: [${owner.githubUrl}](${owner.githubUrl}). Repositories: [${owner.githubRepositoriesUrl}](${owner.githubRepositoriesUrl}).

---

Source: [wkkny/Devsite](https://github.com/wkkny/Devsite). Index for agents: [llms.txt](${url('/llms.txt')}).
`
}

export function buildRobotsTxt() {
  return `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${url('/sitemap.xml')}
`
}

export function buildSitemapXml() {
  const pages = [url('/'), url('/index.md'), url('/llms.txt'), url(owner.resumeUrl)]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((page) => `  <url><loc>${escapeHtml(page)}</loc></url>`).join('\n')}
</urlset>
`
}

/** schema.org data for search engines and agents that read JSON-LD. */
export function buildJsonLd() {
  const person = {
    '@type': 'Person',
    '@id': url('/#person'),
    name: owner.displayName,
    jobTitle: owner.role,
    description: owner.bio,
    url: url('/'),
    email: `mailto:${owner.email}`,
    address: { '@type': 'PostalAddress', addressLocality: owner.location },
    sameAs: [owner.githubUrl, owner.linkedinUrl, owner.xUrl],
    knowsAbout: techStack.map((tech) => tech.name),
    subjectOf: projects.map((project) => ({
      '@type': 'SoftwareSourceCode',
      name: project.name,
      description: project.description,
      codeRepository: project.href,
      programmingLanguage: project.stack,
    })),
  }
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      person,
      {
        '@type': 'ProfilePage',
        '@id': url('/#profile'),
        url: url('/'),
        name: `${owner.displayName} — ${owner.role}`,
        mainEntity: { '@id': person['@id'] },
      },
    ],
  }
  // A "<" inside a JSON string could close the script tag, so write it as an escape.
  return JSON.stringify(graph).replaceAll('<', '\\u003c')
}

/** Plain HTML for readers that never run the app: crawlers and fetch-only agents. */
export function buildStaticHtml() {
  const link = (href: string, text: string) => `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>`
  return `<main>
      <h1>${escapeHtml(owner.displayName)}</h1>
      <p>${escapeHtml(owner.role)} · ${escapeHtml(owner.location)}</p>
      <p>${escapeHtml(owner.bio)}</p>
      <h2>Contact</h2>
      <ul>
${contacts.map((contact) => `        <li>${escapeHtml(contact.label)}: ${link(contact.href, contact.text)}</li>`).join('\n')}
        <li>${link(resume.href, resume.text)}</li>
      </ul>
      <h2>Projects</h2>
${projects
  .map(
    (project) => `      <h3>${link(project.href, project.name)}</h3>
      <p>${escapeHtml(project.description)}</p>
      <p>Stack: ${escapeHtml(project.stack.join(', '))}</p>`,
  )
  .join('\n')}
      <h2>Tech stack</h2>
      <ul>
${techStack.map((tech) => `        <li>${link(tech.href, tech.name)}</li>`).join('\n')}
      </ul>
      <p>${link(url('/index.md'), 'This page as Markdown')} · ${link(url('/llms.txt'), 'llms.txt')}</p>
    </main>`
}

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}
