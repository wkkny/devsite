import type { Plugin } from 'vite'

import { portfolioOwner } from '../src/data.ts'
import {
  buildIndexMarkdown,
  buildJsonLd,
  buildLlmsTxt,
  buildStaticHtml,
  buildRobotsTxt,
  buildSitemapXml,
} from './agent-content.ts'

const files = {
  'llms.txt': { build: buildLlmsTxt, type: 'text/plain; charset=utf-8' },
  'index.md': { build: buildIndexMarkdown, type: 'text/markdown; charset=utf-8' },
  'robots.txt': { build: buildRobotsTxt, type: 'text/plain; charset=utf-8' },
  'sitemap.xml': { build: buildSitemapXml, type: 'application/xml; charset=utf-8' },
} as const

/**
 * Makes the site readable without running the app. It writes llms.txt, index.md, robots.txt and
 * sitemap.xml from src/data.ts, and adds structured data, alternate links and a static copy of the
 * content to index.html. The copy sits inside #root, hidden, because crawlers skip <noscript>. React
 * replaces it when the app mounts, and a <noscript> style reveals it for visitors without JavaScript.
 * The dev server serves the same files.
 */
export function agentFiles(): Plugin {
  return {
    name: 'agent-files',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = request.url?.split('?')[0]?.slice(1)
        const file = name && name in files ? files[name as keyof typeof files] : undefined
        if (!file) return next()
        response.setHeader('Content-Type', file.type)
        response.end(file.build())
      })
    },
    generateBundle() {
      for (const [fileName, file] of Object.entries(files)) {
        this.emitFile({ type: 'asset', fileName, source: file.build() })
      }
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html) => ({
        html: html.replace('<div id="root"></div>', `<div id="root"><div hidden>${buildStaticHtml()}</div></div>`),
        tags: [
          { tag: 'link', attrs: { rel: 'canonical', href: `${portfolioOwner.siteUrl}/` }, injectTo: 'head' },
          {
            tag: 'link',
            attrs: { rel: 'alternate', type: 'text/markdown', href: '/index.md', title: 'Portfolio as Markdown' },
            injectTo: 'head',
          },
          { tag: 'link', attrs: { rel: 'alternate', type: 'text/plain', href: '/llms.txt', title: 'llms.txt' }, injectTo: 'head' },
          { tag: 'script', attrs: { type: 'application/ld+json' }, children: buildJsonLd(), injectTo: 'head' },
          { tag: 'noscript', children: '<style>#root > [hidden] { display: block !important; }</style>', injectTo: 'head' },
        ],
      }),
    },
  }
}
