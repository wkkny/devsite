import { useEffect, useRef } from 'react'
import { m, useInView } from 'motion/react'
import { SiElectron, SiFastapi, SiOllama, SiReact, SiSwift, SiTailwindcss, SiTypescript, SiVite } from 'react-icons/si'
import type { IconType } from 'react-icons'

import { SectionHeading } from '@/sections/section-heading'
import { Tooltip, TooltipGroup } from '@/components/tooltip'
import { techStack } from '@/data'
import { useReducedMotion } from '@/lib/media'
import { revealFade, revealRise, revealViewport } from '@/motion/reveal'

// Keys match the `icon` names in techStack (data.ts).
const icons: Record<(typeof techStack)[number]['icon'], IconType> = {
  SiReact,
  SiTypescript,
  SiElectron,
  SiSwift,
  SiFastapi,
  SiOllama,
  SiTailwindcss,
  SiVite,
}

function TechLogos({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul className="tech-marquee-set flex shrink-0 items-center gap-12 pr-12 sm:gap-16 sm:pr-16" aria-hidden={hidden || undefined}>
      {techStack.map((tech) => {
        const Icon = icons[tech.icon]
        return (
          <li key={tech.name} className="shrink-0">
            <Tooltip content={tech.name}>
              <a
                href={tech.href}
                target="_blank"
                rel="noreferrer"
                aria-label={hidden ? undefined : tech.name}
                tabIndex={hidden ? -1 : undefined}
                className="flex size-10 items-center justify-center rounded-md text-foreground transition-colors duration-200 hover:text-portfolio-blue focus-visible:text-portfolio-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-12"
              >
                <Icon aria-hidden="true" className="size-full" />
              </a>
            </Tooltip>
          </li>
        )
      })}
    </ul>
  )
}

export function TechStackSection() {
  const reducedMotion = useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const marqueeRef = useRef<HTMLDivElement>(null)
  const sectionInView = useInView(sectionRef, revealViewport)

  // Pause the continuous marquee animation while scrolled off-screen to avoid idle GPU work.
  useEffect(() => {
    const marquee = marqueeRef.current
    if (!marquee || reducedMotion || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete marquee.dataset.offscreen
      else marquee.dataset.offscreen = ''
    })
    observer.observe(marquee)
    return () => {
      observer.disconnect()
      delete marquee.dataset.offscreen
    }
  }, [reducedMotion])

  return (
    <m.section
      ref={sectionRef}
      id="tech-stack"
      aria-labelledby="tech-stack-heading"
      variants={reducedMotion ? revealFade : revealRise}
      initial="hidden"
      animate={sectionInView ? 'shown' : 'hidden'}
      className="flex flex-col"
    >
      <div className="mb-4">
        <SectionHeading id="tech-stack-heading">Tech stack</SectionHeading>
        <p className="mt-2 text-sm text-muted-foreground">
          The tools I use to build the apps and sites in my projects.
        </p>
      </div>

      {/* Two identical sets scroll by in a loop. Under reduced motion there's no loop: the sets are
          hidden and the single set wraps onto as many rows as it needs. */}
      <TooltipGroup side="top">
        <div ref={marqueeRef} className="tech-marquee relative mt-6 w-full overflow-hidden">
          <div className="tech-marquee-track flex w-max">
            <TechLogos />
            <TechLogos hidden />
          </div>
          <div aria-hidden="true" className="tech-marquee-fade tech-marquee-fade-start pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-background to-transparent sm:w-24" />
          <div aria-hidden="true" className="tech-marquee-fade tech-marquee-fade-end pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent sm:w-24" />
        </div>
      </TooltipGroup>

    </m.section>
  )
}
