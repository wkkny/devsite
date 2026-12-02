import { lazy, Suspense, useState, type MouseEvent } from 'react'
import { FiDownload, FiFileText } from 'react-icons/fi'

import { loadResume } from '@/components/portfolio/resume-pdf'
import { Tooltip } from '@/components/tooltip'
import { portfolioOwner } from '@/data'
import { PHONE_QUERY, useMediaQuery } from '@/lib/media'

const loadViewer = () => import('@/components/portfolio/resume-viewer')
const ResumeViewer = lazy(loadViewer)

/**
 * Opens the résumé in a viewer over the page, so a visitor can read it before deciding to
 * download. Like the booking button, nothing heavy loads up front: the viewer and pdf.js are
 * fetched once a visitor shows intent. It's a real link underneath, so a modified click, or a
 * page without JavaScript, still reaches the PDF. On a phone the sheet is too small to read, so
 * there the link simply downloads the PDF.
 */
export function ResumeButton() {
  const [open, setOpen] = useState(false)
  // Stays mounted after the first open, so the exit animation can finish before it unmounts.
  const [wanted, setWanted] = useState(false)
  const phone = useMediaQuery(PHONE_QUERY)

  function warm() {
    if (phone) return
    void loadViewer()
    void loadResume().catch(() => {})
  }

  function openViewer(event: MouseEvent<HTMLAnchorElement>) {
    // Let new-tab and new-window clicks through to the plain link.
    if (phone || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    setWanted(true)
    setOpen(true)
  }

  return (
    <>
      <Tooltip content={phone ? 'Download my CV' : 'Read my CV here, then download it'}>
        <a
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 font-medium press hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          href={portfolioOwner.resumeUrl}
          {...(phone
            ? { download: portfolioOwner.resumeFileName }
            : { target: '_blank', rel: 'noreferrer', 'aria-haspopup': 'dialog' })}
          onClick={openViewer}
          onPointerEnter={warm}
          onFocus={warm}
          onTouchStart={warm}
        >
          Resume
          {phone ? <FiDownload aria-hidden="true" /> : <FiFileText aria-hidden="true" />}
        </a>
      </Tooltip>
      {wanted && !phone && (
        <Suspense fallback={null}>
          <ResumeViewer open={open} onOpenChange={setOpen} />
        </Suspense>
      )}
    </>
  )
}
