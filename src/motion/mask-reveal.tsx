import { useRef, type ReactNode } from 'react'
import { motion, useInView, type Variants } from 'motion/react'

import { EASE_OUT } from '@/lib/ease'
import { useReducedMotion } from '@/lib/media'
import { heroHold } from '@/motion/reveal'

// The delay is resolved when the reveal starts, so a heading reached by scrolling doesn't wait.
// Both variants set y and opacity so flipping reduced motion before reveal snaps cleanly to the
// new starting state while off-screen, and flipping after reveal leaves the settled state untouched.
const slide: Variants = {
  hidden: { y: '105%', opacity: 1, transition: { duration: 0 } },
  shown: () => ({ y: 0, opacity: 1, transition: { duration: 0.65, ease: EASE_OUT, delay: heroHold() } }),
}
const fade: Variants = {
  hidden: { opacity: 0, y: 0, transition: { duration: 0 } },
  shown: { opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT } },
}

/**
 * A line of display type that slides up out of its own baseline the first time it scrolls into
 * view: the same gesture as the hero name, kept for headings so they don't share the copy's blur.
 */
export function MaskReveal({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  return (
    // The line itself is watched: the text starts clipped below it, so it never counts as visible.
    <span ref={ref} className="block overflow-hidden pb-[0.08em]">
      <motion.span
        className="inline-block"
        variants={reducedMotion ? fade : slide}
        initial="hidden"
        animate={inView ? 'shown' : 'hidden'}
      >
        {children}
      </motion.span>
    </span>
  )
}
