import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type KeyboardEvent, type MouseEvent } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { FaXTwitter } from 'react-icons/fa6'
import { FiArrowUpRight, FiCheck, FiChevronDown, FiGithub, FiMail } from 'react-icons/fi'

import { BookCallButton } from '@/features/contact/book-call-button'
import { ResumeButton } from '@/features/resume/resume-button'
import type { EmailMenuOpenIntent, EmailMenuProps } from '@/features/contact/email-menu'
import type { MailClient } from '@/features/contact/mail-clients'
import { useEmailFeedback } from '@/features/contact/use-email-feedback'
import { Tooltip, TooltipGroup } from '@/components/tooltip'
import { portfolioOwner, socialLinks } from '@/data'
import { EASE_OUT, SPRING_SWAP } from '@/lib/ease'
import { useMediaQuery, useReducedMotion } from '@/lib/media'

let emailMenuPromise: Promise<typeof import('@/features/contact/email-menu')> | null = null
function loadEmailMenu() {
  emailMenuPromise ??= import('@/features/contact/email-menu').catch((error) => {
    emailMenuPromise = null
    throw error
  })
  return emailMenuPromise
}

// If the optional envelope flight chunk fails to load, land the feedback right away so contact
// confirmation is never lost and the app never crashes.
const MailFlight = lazy<ComponentType<{ onComplete: () => void }>>(() =>
  import('@/features/contact/mail-flight')
    .then((module) => ({ default: module.MailFlight }))
    .catch(() => ({
      default: function MailFlightFallback({ onComplete }: { onComplete: () => void }) {
        useEffect(() => {
          onComplete()
        }, [onComplete])
        return null
      },
    })),
)

const socialIcons = {
  x: FaXTwitter,
  github: FiGithub,
} as const

// Phones and tablets: no hover, and a finger for a pointer. Webmail compose links don't open a
// compose window in mobile browsers, so there the menu offers only the device's own mail app.
const TOUCH_QUERY = '(hover: none) and (pointer: coarse)'
const EMAIL_SUBJECT = encodeURIComponent('Reaching out via your portfolio')
const EMAIL_MAILTO_HREF = `mailto:${portfolioOwner.email}?subject=${EMAIL_SUBJECT}`

const EMAIL_TRIGGER_CLASS =
  'email-trigger group inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background pr-2 pl-2.5 leading-none font-medium text-muted-foreground press hover:bg-muted hover:text-foreground focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-muted aria-expanded:text-foreground'

export function SocialLinks() {
  const { feedback, feedbackCount, announcement, show, showError, reset, cancel, watchForMailApp, holdOffer } =
    useEmailFeedback()
  // The client the envelope is flying off to acknowledge, while it flies. The ref lets a landing
  // tell whether a newer action has already replaced its flight.
  const [flight, setFlight] = useState<MailClient | null>(null)
  const flightRef = useRef<MailClient | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [EmailMenuComponent, setEmailMenuComponent] = useState<ComponentType<EmailMenuProps> | null>(null)
  const [openOnMount, setOpenOnMount] = useState<EmailMenuOpenIntent | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  // The pill eases to the width of whichever label is showing, measured off a hidden copy.
  // Use a callback ref so swapping the trigger when the lazy menu mounts reattaches the observer
  // cleanly and never observes a detached 0px element.
  const [labelMeasureNode, setLabelMeasureNode] = useState<HTMLSpanElement | null>(null)
  const [labelWidth, setLabelWidth] = useState<number | null>(null)
  const initialLabelWidthRef = useRef<number | null>(null)
  const labelWidthRef = useRef<number | null>(null)
  useLayoutEffect(() => {
    labelWidthRef.current = labelWidth
  })
  useLayoutEffect(() => {
    const measure = labelMeasureNode
    if (!measure || !measure.isConnected) return
    const syncWidth = () => {
      if (!measure.isConnected) return
      const next = Math.round(measure.offsetWidth)
      if (next <= 0) return
      if (initialLabelWidthRef.current === null) {
        initialLabelWidthRef.current = next
        return
      }
      if (labelWidthRef.current !== null || next !== initialLabelWidthRef.current) {
        setLabelWidth((current) => (current === next ? current : next))
      }
    }
    syncWidth()
    const observer = new ResizeObserver(syncWidth)
    observer.observe(measure)
    return () => observer.disconnect()
  }, [labelMeasureNode])
  const reducedMotion = useReducedMotion()
  const touchDevice = useMediaQuery(TOUCH_QUERY)

  function warmMenu() {
    void loadEmailMenu().catch(() => undefined)
  }

  // An open asked for before the menu's code arrives. Escape, moving focus away, or pressing
  // elsewhere withdraws it, so a slow download never opens the menu late and pulls focus back.
  const pendingIntentRef = useRef<EmailMenuOpenIntent | null>(null)
  const stopWatchingOutsideRef = useRef<(() => void) | null>(null)
  // The trigger is swapped for the menu's own when the code arrives; focus follows it there.
  const refocusTriggerRef = useRef(false)

  function cancelPendingOpen() {
    pendingIntentRef.current = null
    stopWatchingOutsideRef.current?.()
    stopWatchingOutsideRef.current = null
  }

  useEffect(() => cancelPendingOpen, [])

  useLayoutEffect(() => {
    if (!EmailMenuComponent || !refocusTriggerRef.current) return
    refocusTriggerRef.current = false
    triggerRef.current?.focus({ preventScroll: true })
  }, [EmailMenuComponent])

  function openLazyMenu(intent: EmailMenuOpenIntent) {
    pendingIntentRef.current = intent
    if (!stopWatchingOutsideRef.current) {
      const onPointerDown = (event: PointerEvent) => {
        if (!triggerRef.current?.contains(event.target as Node)) cancelPendingOpen()
      }
      document.addEventListener('pointerdown', onPointerDown, true)
      stopWatchingOutsideRef.current = () => document.removeEventListener('pointerdown', onPointerDown, true)
    }
    void loadEmailMenu()
      .then((module) => {
        const pending = pendingIntentRef.current
        cancelPendingOpen()
        refocusTriggerRef.current = document.activeElement === triggerRef.current
        setOpenOnMount(pending)
        setEmailMenuComponent(() => module.default)
      })
      .catch(() => {
        const wanted = pendingIntentRef.current !== null
        cancelPendingOpen()
        if (wanted) showError('Could not open email menu. Use the email link to open your mail app.')
      })
  }

  function handlePreloadClick(event: MouseEvent<HTMLButtonElement>) {
    openLazyMenu(event.detail === 0 ? 'first' : 'click')
  }

  function handlePreloadKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape' && pendingIntentRef.current) {
      event.preventDefault()
      cancelPendingOpen()
    } else if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openLazyMenu('first')
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      openLazyMenu('last')
    }
  }

  function setFlightClient(client: MailClient | null) {
    flightRef.current = client
    setFlight(client)
  }

  // Every new action starts clean: no earlier flight landing on it, no earlier result or check.
  function cancelPending() {
    cancel()
    setFlightClient(null)
  }

  async function copyEmail() {
    cancelPending()
    try {
      await navigator.clipboard.writeText(portfolioOwner.email)
      show({ kind: 'copied' }, 'Email address copied to clipboard.')
    } catch {
      showError('Could not copy email address. Use the email link to open your mail app.')
    }
  }

  // The link itself opens the client, straight from the click; this only acknowledges it. The
  // label waits for the envelope to leave, so it doesn't grow underneath the flight.
  function acknowledgeSend(client: MailClient) {
    cancelPending()
    if (client.id === 'mailto') watchForMailApp()
    if (reducedMotion) {
      show({ kind: 'opened', client }, `${client.opened}.`)
      return
    }
    reset()
    setFlightClient(client)
  }

  // The offer's button is about to go, so keyboard focus moves to the pill instead of the page.
  function copyFromOffer(event: MouseEvent<HTMLButtonElement>) {
    if (event.currentTarget === document.activeElement) triggerRef.current?.focus()
    void copyEmail()
  }

  function landFlight() {
    const client = flightRef.current
    if (!client) return
    setFlightClient(null)
    show({ kind: 'opened', client }, `${client.opened}.`)
  }

  const landFlightRef = useRef(landFlight)
  useLayoutEffect(() => {
    landFlightRef.current = landFlight
  })

  // A webmail tab takes focus straight away, and the page's animation frames stop with it. Land
  // the flight there and then, so a visitor coming back finds it settled, not still to play.
  useEffect(() => {
    if (!flight) return
    const land = () => landFlightRef.current()
    window.addEventListener('blur', land)
    document.addEventListener('visibilitychange', land)
    return () => {
      window.removeEventListener('blur', land)
      document.removeEventListener('visibilitychange', land)
    }
  }, [flight])

  // The pill only says "Email"; the tooltip gives the address itself.
  const emailTooltip = feedback.kind === 'error' ? 'Could not copy email' : portfolioOwner.email
  // Results the pill reports itself: its label, and the icon at its end. The pill stays "Email"
  // for the rest, whose notes sit beside it.
  const pillResult =
    feedback.kind === 'copied'
      ? { id: 'copied', label: 'Copied', icon: <FiCheck className="size-3.5 text-green-600 dark:text-green-400" /> }
      : feedback.kind === 'opened'
        ? { id: `opened-${feedback.client.id}`, label: feedback.client.opened, icon: <FiArrowUpRight className="size-3.5 text-foreground" /> }
        : null
  const showingFeedback = pillResult !== null

  // The visible label is also the button's accessible name, so the two never disagree.
  const labelContent = pillResult ? <span className="text-foreground">{pillResult.label}</span> : 'Email'
  const labelKey = pillResult ? `${pillResult.id}-label` : 'email-label'
  const iconKey = pillResult ? `${pillResult.id}-icon-${feedbackCount}` : 'chevron'
  // The label rolls: the old text lifts away, the new one rises from just below under a soft blur.
  const labelInitial = reducedMotion
    ? { opacity: 0 }
    : { opacity: 0, y: 6, filter: 'blur(2px)' }
  const labelAnimate = reducedMotion
    ? { opacity: 1 }
    : { opacity: 1, y: 0, filter: 'blur(0px)' }
  const labelExit = reducedMotion
    ? { opacity: 0 }
    : { opacity: 0, y: -6, filter: 'blur(2px)' }
  // The new icon pops in with a small twist; the old one shrinks away. When the envelope takes
  // off, the flying copy replaces it at once instead.
  const iconInitial = reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5, rotate: -20 }
  const iconAnimate = reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, rotate: 0 }
  const iconExit = reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5, rotate: 20 }
  const mailIconVariants = {
    entering: iconInitial,
    shown: iconAnimate,
    hidden: (launching: boolean) => (launching ? { opacity: 0, transition: { duration: 0 } } : iconExit),
  }
  const swapTransition = reducedMotion ? { duration: 0.12, ease: EASE_OUT } : SPRING_SWAP
  // The notes beside the pill slide in from it.
  const noteMotion = {
    initial: reducedMotion ? { opacity: 0 } : { opacity: 0, x: -4 },
    animate: reducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 },
    exit: { opacity: 0 },
    transition: { duration: 0.2, ease: EASE_OUT },
  }

  const triggerContent = (
    <>
      <span ref={setLabelMeasureNode} aria-hidden="true" className="invisible absolute whitespace-nowrap">
        {labelContent}
      </span>
      <m.span
        className="inline-grid place-items-start overflow-hidden"
        initial={false}
        animate={labelWidth === null ? undefined : { width: labelWidth }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.24, ease: EASE_OUT }}
      >
        <AnimatePresence initial={false} mode="popLayout">
          <m.span
            key={labelKey}
            animate={labelAnimate}
            className="col-start-1 row-start-1 whitespace-nowrap"
            exit={labelExit}
            initial={labelInitial}
            transition={swapTransition}
          >
            {labelContent}
          </m.span>
        </AnimatePresence>
      </m.span>
      <span aria-hidden="true" className="relative size-4 shrink-0">
        {/* The envelope leaves for its flight and pops back once it has gone. */}
        <AnimatePresence custom={flight !== null} initial={false} mode="popLayout">
          {!flight && (
            <m.span
              key="email-icon"
              animate="shown"
              className="absolute inset-0 flex items-center justify-center"
              exit="hidden"
              initial="entering"
              transition={swapTransition}
              variants={mailIconVariants}
            >
              <FiMail className="size-4" />
            </m.span>
          )}
        </AnimatePresence>
        {/* Launched from the slot itself, so the envelope never leaves a frame of empty pill. */}
        {flight && (
          <Suspense fallback={null}>
            <MailFlight onComplete={landFlight} />
          </Suspense>
        )}
      </span>
      {/* The end of the pill says what a press does next: the chevron while it opens a menu,
          turning over while the menu is open (driven by the menu's aria-expanded, since the
          tooltip marks the trigger open on hover too), and the result in its place while one
          shows: a tick once copied, an arrow once a client opened. */}
      <span aria-hidden="true" className="relative -ml-0.5 size-3.5 shrink-0">
        <AnimatePresence initial={false} mode="popLayout">
          <m.span
            key={iconKey}
            animate={iconAnimate}
            className="absolute inset-0 flex items-center justify-center"
            exit={iconExit}
            initial={iconInitial}
            transition={swapTransition}
          >
            {pillResult?.icon ?? (
              <FiChevronDown className="size-3 opacity-60 transition-[rotate] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-aria-expanded:rotate-180 motion-reduce:transition-none" />
            )}
          </m.span>
        </AnimatePresence>
      </span>
    </>
  )

  const feedbackNotes = (
    <>
      {/* If the mail app may not have opened, the way out sits right beside the question. */}
      <AnimatePresence initial={false}>
        {feedback.kind === 'no-mail-app' && (
          <m.span
            {...noteMotion}
            className="inline-flex items-center gap-1.5 whitespace-nowrap"
            onBlur={() => holdOffer('focus', false)}
            onFocus={() => holdOffer('focus', true)}
            onPointerEnter={() => holdOffer('hover', true)}
            onPointerLeave={() => holdOffer('hover', false)}
          >
            Didn't open?
            <button
              className="h-8 rounded-md px-1 font-medium text-foreground underline decoration-muted-foreground underline-offset-4 press hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={copyFromOffer}
              type="button"
            >
              Copy address
            </button>
          </m.span>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {feedback.kind === 'error' && (
          <m.a
            {...noteMotion}
            className="min-w-0 break-all text-foreground underline underline-offset-4"
            href={EMAIL_MAILTO_HREF}
          >
            {portfolioOwner.email}
          </m.a>
        )}
      </AnimatePresence>
    </>
  )

  const tooltipDisabled = showingFeedback || flight !== null || menuOpen

  const preloadedTrigger = (
    <span className="inline-flex max-w-full min-w-0 items-center gap-2">
      <Tooltip content={emailTooltip} side="top" disabled={tooltipDisabled}>
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className={EMAIL_TRIGGER_CLASS}
          onClick={handlePreloadClick}
          onKeyDown={handlePreloadKeyDown}
          onPointerEnter={warmMenu}
          onFocus={warmMenu}
          onBlur={cancelPendingOpen}
          onTouchStart={warmMenu}
        >
          {triggerContent}
        </button>
      </Tooltip>
      {feedbackNotes}
    </span>
  )

  return (
    <nav aria-label="Social links and contact information" className="mt-5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <TooltipGroup side="top">
      {socialLinks.map((link) => {
        const Icon = socialIcons[link.platform]

        return (
          <Tooltip key={link.platform} content={link.label}>
            <a
              aria-label={'ariaLabel' in link ? link.ariaLabel : undefined}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 font-medium press hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href={link.href}
              target="_blank"
              rel="noreferrer"
            >
              {link.text}
              <Icon aria-hidden="true" />
            </a>
          </Tooltip>
        )
      })}
      {EmailMenuComponent ? (
        <EmailMenuComponent
          open={menuOpen}
          openOnMount={openOnMount}
          triggerRef={triggerRef}
          onOpenChange={setMenuOpen}
          touchDevice={touchDevice}
          tooltipContent={emailTooltip}
          tooltipDisabled={tooltipDisabled}
          trigger={
            <button ref={triggerRef} type="button" className={EMAIL_TRIGGER_CLASS}>
              {triggerContent}
            </button>
          }
          notes={feedbackNotes}
          onCopyEmail={copyEmail}
          onSelectClient={acknowledgeSend}
        />
      ) : (
        preloadedTrigger
      )}
      <BookCallButton />
      <ResumeButton />
      </TooltipGroup>
      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </nav>
  )
}
