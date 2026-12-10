import { next, rewrite } from '@vercel/functions'

// Vercel serves the static index.html before it checks `rewrites`, so content negotiation for
// agents has to happen here, ahead of the filesystem. Requests that accept text/markdown get /index.md.
export default function proxy(request: Request) {
  const accept = request.headers.get('accept') ?? ''
  if (/\btext\/markdown\b/i.test(accept)) {
    return rewrite(new URL('/index.md', request.url))
  }
  return next()
}
