import type { ComponentProps } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { LuMoon, LuSun } from 'react-icons/lu'

import { Button } from '@/components/ui/button'
import { useTheme } from '@/features/theme/theme-context'
import { warmThemeTransition } from '@/features/theme/theme-preload'
import { SPRING_SWAP } from '@/lib/ease'
import { useReducedMotion } from '@/lib/media'

let soundModule: Promise<typeof import('@/features/theme/click-sound')> | null = null
function loadClickSound() {
  soundModule ??= import('@/features/theme/click-sound')
  return soundModule
}

// Spreads the rest of its props so a wrapper such as Tooltip can attach its handlers.
function ThemeToggle({
  className,
  onClick,
  ...props
}: Omit<ComponentProps<typeof Button>, 'className'> & { className?: string }) {
  const { theme, isTransitioning, toggleTheme } = useTheme()
  const reducedMotion = useReducedMotion()
  const nextTheme = theme === 'dark' ? 'light' : 'dark'
  const Icon = nextTheme === 'dark' ? LuMoon : LuSun

  function warm() {
    warmThemeTransition()
    void loadClickSound()
      .then((module) => module.warmClickSound())
      .catch(() => undefined)
  }

  function handleToggle(event: Parameters<NonNullable<typeof onClick>>[0]) {
    onClick?.(event)
    const rect = event.currentTarget.getBoundingClientRect()
    if (!toggleTheme({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })) return

    void loadClickSound()
      .then((module) => module.playClickSound(nextTheme === 'dark' ? 0.85 : 1.25))
      .catch(() => undefined)
  }

  return (
    <Button
      {...props}
      type="button"
      variant="ghost"
      size="icon"
      // Busy, not disabled: a press during the switch is queued and sends the theme straight back.
      aria-busy={isTransitioning || undefined}
      aria-label={`Switch to ${nextTheme} mode`}
      onClick={handleToggle}
      onPointerEnter={(event) => {
        props.onPointerEnter?.(event)
        warm()
      }}
      onFocus={(event) => {
        props.onFocus?.(event)
        warm()
      }}
      onTouchStart={(event) => {
        props.onTouchStart?.(event)
        warm()
      }}
      className={className}
    >
      {/* The sun and moon trade places with a quarter turn. */}
      <AnimatePresence initial={false} mode="popLayout">
        <m.span
          key={nextTheme}
          className="flex"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.5 }}
          animate={reducedMotion ? { opacity: 1 } : { opacity: 1, rotate: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.5 }}
          transition={reducedMotion ? { duration: 0.15 } : SPRING_SWAP}
        >
          <Icon aria-hidden="true" className="size-5" />
        </m.span>
      </AnimatePresence>
    </Button>
  )
}

export { ThemeToggle }
