import type { VercelRequest, VercelResponse } from "@vercel/node"

// vercel.json rewrites unknown paths here when the caller asks for Markdown, so agents get a real 404
// with something to follow, instead of the HTML error page.
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(404)
  res.setHeader("Content-Type", "text/markdown; charset=utf-8")
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=3600")
  res.send(`# 404: page not found

There is nothing at this path. This site is a single page; everything on it is available as Markdown.

- [Portfolio as Markdown](/index.md)
- [llms.txt](/llms.txt)
- [Sitemap](/sitemap.xml)
`)
}
