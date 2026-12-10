import type { PDFDocumentProxy } from 'pdfjs-dist'

import { portfolioOwner } from '@/data'

let docPromise: Promise<PDFDocumentProxy> | null = null

/**
 * The résumé, parsed. pdf.js is a large library, so it is only fetched once a visitor shows
 * intent (hover, focus or touch on the pill) and the parsed document is kept, so opening the
 * viewer is instant after that. A failed load is forgotten so the next attempt can retry.
 */
export function loadResume() {
  docPromise ??= (async () => {
    const [pdfjs, { default: workerSrc }] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
    pdfjs.GlobalWorkerOptions.workerSrc = workerSrc
    return pdfjs.getDocument({ url: portfolioOwner.resumeUrl }).promise
  })().catch((error) => {
    docPromise = null
    throw error
  })
  return docPromise
}
