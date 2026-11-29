import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { getCalApi } from '@calcom/embed-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { FiCalendar } from 'react-icons/fi'
import { TbLoader2 } from 'react-icons/tb'

import { Tooltip } from '@/components/tooltip'
import { useTheme } from '@/components/theme-context'
import { portfolioOwner } from '@/data'
import { EASE_OUT, SPRING_SWAP } from '@/lib/ease'

const NAMESPACE = 'book-call'
const BRAND = '#0095ff' // --portfolio-blue; the booker lives in an iframe and can't read our CSS vars.
// If Cal never reports back (a blocked script, a dropped connection), the spinner gives up rather
// than spinning forever.
const PENDING_TIMEOUT_MS = 15_000

type CalApi = Awaited<ReturnType<typeof getCalApi>>

/**
 * Opens Cal.com's scheduler in a modal over the page. Cal's embed script is only fetched once a
 * visitor shows intent (hover, focus or touch), so it costs nothing on first load. It's a real link
 * underneath: a modified click, or a page without JavaScript, still reaches the booking page.
 *
 * Cal's booker is a whole web app in an iframe and takes a second or more to boot, so from the
 * click until it reports ready, the calendar icon turns into a spinner.
 */
export function BookCallButton() {
  const { theme } = useTheme()
  const reducedMotion = useReducedMotion()
  const calRef = useRef<Promise<CalApi> | null>(null)
  // Once the booker has loaded, Cal reopens that same modal instantly, so later opens skip the spinner.
  const readyRef = useRef(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (!pending) return
    const timeout = window.setTimeout(() => setPending(false), PENDING_TIMEOUT_MS)
    return () => window.clearTimeout(timeout)
  }, [pending])

  function loadCal() {
    calRef.current ??= getCalApi({ namespace: NAMESPACE }).then((cal) => {
      cal('ui', {
        hideEventTypeDetails: false,
        layout: 'month_view',
        cssVarsPerTheme: { light: { 'cal-brand': BRAND }, dark: { 'cal-brand': BRAND } },
      })
      cal('on', {
        action: 'linkReady',
        callback: () => {
          readyRef.current = true
          setPending(false)
        },
      })
      cal('on', { action: 'linkFailed', callback: () => setPending(false) })
      cal('on', { action: '__closeIframe', callback: () => setPending(false) })
      return cal
    })
    return calRef.current
  }

  async function openModal(event: MouseEvent<HTMLAnchorElement>) {
    // Let new-tab and new-window clicks through to the plain link.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    if (pending) return
    if (!readyRef.current) setPending(true)
    const cal = await loadCal()
    cal('ui', { theme })
    cal('modal', { calLink: portfolioOwner.calLink, config: { layout: 'month_view', theme } })
  }

  const iconMotion = {
    initial: reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5 },
    animate: reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 },
    exit: reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5 },
    transition: reducedMotion ? { duration: 0.12, ease: EASE_OUT } : SPRING_SWAP,
  }

  return (
    <>
    <Tooltip content={pending ? 'Opening calendar…' : 'Pick a time on Cal.com'}>
      <a
        aria-busy={pending || undefined}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 font-medium press hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-busy:cursor-progress aria-busy:text-foreground"
        href={`https://cal.com/${portfolioOwner.calLink}`}
        target="_blank"
        rel="noreferrer"
        onClick={openModal}
        onPointerEnter={() => void loadCal()}
        onFocus={() => void loadCal()}
        onTouchStart={() => void loadCal()}
      >
        Book a call
        <span aria-hidden="true" className="relative size-4 shrink-0">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span key={pending ? 'spinner' : 'calendar'} className="absolute inset-0 flex items-center justify-center" {...iconMotion}>
              {pending ? (
                <TbLoader2 data-testid="book-call-spinner" className="size-4 animate-spin motion-reduce:animate-pulse" />
              ) : (
                <FiCalendar className="size-4" />
              )}
            </motion.span>
          </AnimatePresence>
        </span>
      </a>
    </Tooltip>
    <span aria-live="polite" className="sr-only">
      {pending ? 'Opening the booking calendar.' : ''}
    </span>
    </>
  )
}
