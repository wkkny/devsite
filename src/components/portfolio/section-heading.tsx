import { MaskReveal } from '@/components/mask-reveal'
import { cn } from '@/lib/utils'

type SectionHeadingProps = {
  id: string
  children: string
  className?: string
}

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
