import { useLayoutEffect, type ComponentType } from 'react'

import type { RevealColors } from '@/features/theme/pixel-reveal'
import type { WaveOrigin } from '@/features/theme/wave'
import { prefersReducedMotion, REDUCED_MOTION_QUERY } from '@/lib/media'

export const SKIP_FALLBACK_COVER_QUERY = `${REDUCED_MOTION_QUERY}, (pointer: coarse), (max-width: 768px)`

export type PixelRevealProps = { onCovered: () => void; onRevealComplete: () => void; colors: RevealColors; origin: WaveOrigin }

export const loadPixelReveal = (): Promise<{ default: ComponentType<PixelRevealProps> }> =>
  import('@/features/theme/pixel-reveal')
    .then((module) => ({ default: module.PixelReveal }))
    .catch(() => ({
      default: function PixelRevealFallback({ onCovered, onRevealComplete }: PixelRevealProps) {
        useLayoutEffect(() => {
          onCovered()
          onRevealComplete()
        }, [onCovered, onRevealComplete])
        return null
      },
    }))

/** Preloads the fallback pixel-reveal chunk on browsers without View Transitions. */
export function warmThemeTransition() {
  if (prefersReducedMotion()) return
  if (typeof document.startViewTransition !== 'function' && !window.matchMedia(SKIP_FALLBACK_COVER_QUERY).matches) {
    void loadPixelReveal()
  }
}
