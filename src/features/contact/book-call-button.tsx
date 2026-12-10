import { useRef, type MouseEvent } from 'react'
import { getCalApi } from '@calcom/embed-react'
import { FiCalendar } from 'react-icons/fi'

import { Tooltip } from '@/components/tooltip'
import { useTheme } from '@/features/theme/theme-context'
import { portfolioOwner } from '@/data'

const NAMESPACE = 'book-call'
const BRAND = '#0095ff' // --portfolio-blue; the booker lives in an iframe and can't read our CSS vars.

type CalApi = Awaited<ReturnType<typeof getCalApi>>

/**
 * Opens Cal.com's scheduler in a modal over the page. Cal's embed script is only fetched once a
 * visitor shows intent (hover, focus or touch), so it costs nothing on first load. It's a real link
 * underneath: a modified click, or a page without JavaScript, still reaches the booking page.
 */
export function BookCallButton() {
  const { theme } = useTheme()
  const calRef = useRef<Promise<CalApi> | null>(null)

  function loadCal() {
    calRef.current ??= getCalApi({ namespace: NAMESPACE }).then((cal) => {
      cal('ui', {
        hideEventTypeDetails: false,
        layout: 'month_view',
        cssVarsPerTheme: { light: { 'cal-brand': BRAND }, dark: { 'cal-brand': BRAND } },
      })
      return cal
    })
    return calRef.current
  }

  async function openModal(event: MouseEvent<HTMLAnchorElement>) {
    // Let new-tab and new-window clicks through to the plain link.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    const cal = await loadCal()
    cal('ui', { theme })
    cal('modal', { calLink: portfolioOwner.calLink, config: { layout: 'month_view', theme } })
  }

  return (
    <Tooltip content="Pick a time on Cal.com">
      <a
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 font-medium press hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        href={`https://cal.com/${portfolioOwner.calLink}`}
        target="_blank"
        rel="noreferrer"
        onClick={openModal}
        onPointerEnter={() => void loadCal()}
        onFocus={() => void loadCal()}
        onTouchStart={() => void loadCal()}
      >
        Book a call
        <FiCalendar aria-hidden="true" />
      </a>
    </Tooltip>
  )
}
