import { useEffect, useRef, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { FiArrowUpRight, FiDownload, FiX } from 'react-icons/fi'

import { loadResume } from '@/components/portfolio/resume-pdf'
import { portfolioOwner } from '@/data'

const ACTION =
  'inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-sm font-medium text-muted-foreground press hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

type Status = 'loading' | 'ready' | 'error'

/** Draws every page of the résumé, sharp at the container's width and the screen's pixel ratio. */
function ResumePages({ onStatus }: { onStatus: (status: Status) => void }) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let cancelled = false
    let renderedWidth = 0
    let generation = 0

    async function render() {
      const width = Math.floor(container!.clientWidth)
      if (width === 0 || width === renderedWidth) return
      renderedWidth = width
      const run = ++generation
      try {
        const doc = await loadResume()
        const canvases: HTMLCanvasElement[] = []
        for (let number = 1; number <= doc.numPages; number++) {
          const page = await doc.getPage(number)
          const fit = width / page.getViewport({ scale: 1 }).width
          const viewport = page.getViewport({ scale: fit * Math.min(window.devicePixelRatio || 1, 2) })
          const canvas = document.createElement('canvas')
          canvas.width = Math.floor(viewport.width)
          canvas.height = Math.floor(viewport.height)
          canvas.className = 'block w-full rounded-[3px] bg-white shadow-sm'
          canvas.setAttribute('role', 'img')
          canvas.setAttribute('aria-label', `${portfolioOwner.displayName}'s résumé, page ${number} of ${doc.numPages}`)
          await page.render({ canvas, viewport }).promise
          canvases.push(canvas)
        }
        // A newer width started while this one drew; let that one place its pages.
        if (cancelled || run !== generation) return
        container!.replaceChildren(...canvases)
        onStatus('ready')
      } catch {
        if (!cancelled && run === generation) onStatus('error')
      }
    }

    void render()
    const observer = new ResizeObserver(() => void render())
    observer.observe(container)
    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [onStatus])

  return <div ref={containerRef} className="flex flex-col gap-3" />
}

export default function ResumeViewer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [status, setStatus] = useState<Status>('loading')

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {/* Exits are quicker than entrances: the system answers fast once the visitor has decided. */}
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50 transition-opacity duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:duration-200" />
        {/* A modal isn't anchored to its trigger, so it grows from its own centre. It rises a little
            as it settles, under a soft blur; reduced motion keeps only the fade. Centred with auto
            margins so `translate` stays free to animate. */}
        <Dialog.Popup className="fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-1.5rem)] w-[min(46rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-background text-foreground shadow-2xl outline-none transition-[opacity,scale,translate,filter] duration-350 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:translate-y-2 data-ending-style:scale-98 data-ending-style:opacity-0 data-ending-style:blur-[2px] data-ending-style:duration-150 data-starting-style:translate-y-5 data-starting-style:scale-95 data-starting-style:opacity-0 data-starting-style:blur-[6px] motion-reduce:translate-y-0! motion-reduce:scale-100! motion-reduce:blur-none! motion-reduce:duration-200 sm:max-h-[calc(100dvh-3rem)]">
          <header className="flex items-center gap-2 border-b border-border px-4 py-3">
            <Dialog.Title className="mr-auto font-heading text-xl leading-none tracking-[-0.01em]">Resume</Dialog.Title>
            <a className={`${ACTION} max-sm:w-8 max-sm:justify-center max-sm:px-0`} href={portfolioOwner.resumeUrl} target="_blank" rel="noreferrer" aria-label="Open in new tab">
              <span className="max-sm:hidden">Open in new tab</span>
              <FiArrowUpRight aria-hidden="true" />
            </a>
            <a className={ACTION} href={portfolioOwner.resumeUrl} download={portfolioOwner.resumeFileName}>
              Download
              <FiDownload aria-hidden="true" />
            </a>
            <Dialog.Close aria-label="Close résumé" className={`${ACTION} w-8 justify-center px-0`}>
              <FiX aria-hidden="true" className="size-4" />
            </Dialog.Close>
          </header>
          <div className="relative min-h-40 flex-1 overflow-y-auto overscroll-contain bg-muted p-3 sm:p-4">
            {/* Pages fade in as soon as they're drawn, over a blank sheet that holds their place. */}
            <div
              className={`transition-opacity duration-200 ease-out motion-reduce:duration-100 ${status === 'ready' ? 'opacity-100' : 'opacity-0'}`}
            >
              {open && <ResumePages onStatus={setStatus} />}
            </div>
            {status === 'loading' && <div aria-hidden="true" className="absolute inset-3 aspect-[1/1.414] animate-pulse rounded-[3px] bg-white/60 sm:inset-4 dark:bg-white/10" />}
            {status === 'error' && (
              <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">
                <span>
                  The preview didn't load.{' '}
                  <a className="text-foreground underline underline-offset-4" href={portfolioOwner.resumeUrl} target="_blank" rel="noreferrer">
                    Open the PDF directly
                  </a>
                  .
                </span>
              </p>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
