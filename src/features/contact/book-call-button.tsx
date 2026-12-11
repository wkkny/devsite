import { useRef, type MouseEvent } from 'react'
import type { getCalApi as GetCalApi } from '@calcom/embed-react'
import { FiCalendar } from 'react-icons/fi'

import { Tooltip } from '@/components/tooltip'
import { useTheme } from '@/features/theme/theme-context'
import { portfolioOwner } from '@/data'

const NAMESPACE = 'book-call'
const BRAND = '#0095ff' // --portfolio-blue; the booker lives in an iframe and can't read our CSS vars.

type CalApi = Awaited<ReturnType<typeof GetCalApi>>

/**
 * Opens Cal.com's scheduler in a modal over the page. Cal's embed script is only fetched once a
 * visitor shows intent (hover, focus or touch), so it costs nothing on first load. It's a real link
 * underneath: a modified click, or a page without JavaScript, still reaches the booking page.
 */
export function BookCallButton() {
  const { theme } = useTheme()
  const calRef = useRef<Promise<CalApi> | null>(null)
  const calFailedRef = useRef(false)
  const bookingUrl = `https://cal.com/${portfolioOwner.calLink}`

  function loadCal() {
    calRef.current ??= import('@calcom/embed-react')
      .then(({ getCalApi }) => getCalApi({ namespace: NAMESPACE }))
      .then((cal) => {
        calFailedRef.current = false
        cal('ui', {
          hideEventTypeDetails: false,
          layout: 'month_view',
          cssVarsPerTheme: { light: { 'cal-brand': BRAND }, dark: { 'cal-brand': BRAND } },
        })
        return cal
      })
      .catch((error) => {
        calRef.current = null
        calFailedRef.current = true
        throw error
      })
    return calRef.current
  }

  function warmCal() {
    void loadCal().catch(() => undefined)
  }

  async function openModal(event: MouseEvent<HTMLAnchorElement>) {
    // Let new-tab and new-window clicks through to the plain link.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    // If warmup already failed, let the browser follow the real booking link directly.
    if (calFailedRef.current) return
    event.preventDefault()
    try {
      const cal = await loadCal()
      cal('ui', { theme })
      cal('modal', { calLink: portfolioOwner.calLink, config: { layout: 'month_view', theme } })
    } catch {
      window.location.assign(bookingUrl)
    }
  }

  return (
    <Tooltip content="Pick a time on Cal.com">
      <a
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 font-medium press hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        href={bookingUrl}
        target="_blank"
        rel="noreferrer"
        onClick={openModal}
        onPointerEnter={warmCal}
        onFocus={warmCal}
        onTouchStart={warmCal}
      >
        Book a call
        <FiCalendar aria-hidden="true" />
      </a>
    </Tooltip>
  )
}
