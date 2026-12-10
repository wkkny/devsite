import { useEffect, useRef, useState } from 'react'
import { animate, motion } from 'motion/react'
import { FiEye } from 'react-icons/fi'

import { Tooltip } from '@/components/tooltip'
import { portfolioOwner } from '@/data'
import { EASE_OUT } from '@/lib/ease'
import { useReducedMotion } from '@/lib/media'

const VISITED_KEY = 'visitor-counted'
// A count in flight blocks other tabs for this long. If the page closes mid-request,
// the marker goes stale and the next visit counts again.
const PENDING_MS = 10_000

function shouldCountVisit() {
  const marker = window.localStorage.getItem(VISITED_KEY)
  if (marker === null) return true
  // 'done', or '1' from before pending markers existed: already counted.
  if (!marker.startsWith('pending:')) return false
  const startedAt = Number(marker.slice(8))
  return !(Date.now() - startedAt < PENDING_MS)
}

// Counts up from zero once. It writes the text directly, so the count never re-renders React.
function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const settledValueRef = useRef<number | null>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    const node = ref.current
    if (!node) return
    const show = (current: number) => {
      node.textContent = Math.round(current).toLocaleString()
    }
    if (reduce || settledValueRef.current === value) {
      show(value)
      settledValueRef.current = value
      return
    }
    const controls = animate(0, value, {
      duration: 0.38,
      ease: EASE_OUT,
      delay: 0.32,
      onUpdate: show,
      onComplete: () => {
        settledValueRef.current = value
      },
    })
    return () => controls.stop()
  }, [value, reduce])

  return <span ref={ref}>0</span>
}

export function ViewerCounter({ startAnimation }: { startAnimation: boolean }) {
  const [viewers, setViewers] = useState<number | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const reduce = useReducedMotion()

  useEffect(() => {
    const controller = new AbortController()
    const url = portfolioOwner.visitorCounterUrl

    // Count each browser once, and never count local development.
    let countVisit = !(
      import.meta.env.DEV ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
    )
    try {
      if (countVisit && !shouldCountVisit()) countVisit = false
      // Mark before the request so a second tab opened meanwhile doesn't count again.
      else if (countVisit) window.localStorage.setItem(VISITED_KEY, `pending:${Date.now()}`)
    } catch {
      // Storage can be blocked; count the visit and carry on.
    }

    // A failed count shouldn't stop this browser from being counted next time.
    function unmarkVisit() {
      if (!countVisit) return
      try {
        window.localStorage.removeItem(VISITED_KEY)
      } catch {
        // Ignore blocked storage.
      }
    }

    async function loadViewers() {
      try {
        const response = await fetch(url, {
          method: countVisit ? 'POST' : 'GET',
          signal: controller.signal,
          cache: 'no-store',
        })
        if (!response.ok) {
          unmarkVisit()
          setLoadFailed(true)
          return
        }

        const data: unknown = await response.json()
        if (
          typeof data === 'object' &&
          data !== null &&
          'value' in data &&
          typeof data.value === 'number' &&
          Number.isFinite(data.value) &&
          data.value >= 0
        ) {
          setViewers(data.value)
          if (countVisit) {
            try {
              window.localStorage.setItem(VISITED_KEY, 'done')
            } catch {
              // Ignore blocked storage.
            }
          }
        } else {
          unmarkVisit()
          setLoadFailed(true)
        }
      } catch {
        if (!controller.signal.aborted) {
          unmarkVisit()
          setLoadFailed(true)
        }
        // Keep the profile usable when the counter service is unavailable.
      }
    }

    void loadViewers()
    return () => controller.abort()
  }, [])

  return (
    <Tooltip content="Visitors" side="bottom" gap={6} disabled={viewers === null || !startAnimation}>
      <output
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 type-label leading-none text-muted-foreground transition-colors duration-150 hover:text-foreground"
        aria-label={
          viewers !== null
            ? `${viewers.toLocaleString()} visitors`
            : loadFailed
              ? 'Visitor count unavailable'
              : 'Visitor count loading'
        }
      >
        <FiEye aria-hidden="true" className="size-3.5" />
        {viewers === null || !startAnimation ? (
          <span aria-hidden="true" className="inline-flex h-[1.1em] min-w-[3ch] items-center justify-end leading-none tabular-nums">—</span>
        ) : (
          // The number rolls up into place as it starts counting.
          <motion.span
            aria-hidden="true"
            // Holds three digits of room, so the controls beside it don't shift when the count lands.
            className="inline-flex h-[1.1em] min-w-[3ch] items-center justify-end leading-none tabular-nums"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4, filter: 'blur(2px)' }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
          >
            <CountUp value={viewers} />
          </motion.span>
        )}
      </output>
    </Tooltip>
  )
}
