import { MaskReveal } from '@/components/mask-reveal'
import { cn } from '@/lib/utils'

type SectionHeadingProps = {
  /** Matches the owning section's `aria-labelledby`. */
  id: string
  children: string
  className?: string
}

/**
 * The large serif heading that opens each portfolio section, revealed with a mask.
 *
 * Give the heading an `id` and point the section's `aria-labelledby` at it, so screen readers
 * announce the section by its title. Keep the text to a single short line: `MaskReveal` slides it
 * up out of a one-line clip the first time it scrolls into view.
 *
 * @example
 * <motion.section id="writing" aria-labelledby="writing-heading">
 *   <SectionHeading id="writing-heading">Writing</SectionHeading>
 *   ...
 * </motion.section>
 *
 * // `className` is merged after the defaults, so it can override them:
 * <SectionHeading id="writing-heading" className="sm:text-5xl">Writing</SectionHeading>
 */
export function SectionHeading({ id, children, className }: SectionHeadingProps) {
  return (
    <h2
      id={id}
      className={cn('font-heading text-3xl leading-[1.05] tracking-[-0.01em] sm:text-4xl', className)}
    >
      <MaskReveal>{children}</MaskReveal>
    </h2>
  )
}
