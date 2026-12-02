import { useRef, useState } from 'react'
import { motion, useInView } from 'motion/react'
import { FiArrowUpRight, FiGrid, FiList } from 'react-icons/fi'

import { MaskReveal } from '@/components/mask-reveal'
import { Tooltip, TooltipGroup } from '@/components/tooltip'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ProjectCard, type ProjectView } from '@/components/portfolio/project-card'
import { portfolioOwner, projects } from '@/data'
import { LAYOUT_SWAP } from '@/lib/ease'
import { useMediaQuery, useReducedMotion } from '@/lib/media'
import { revealFade, revealItem, revealRise, revealStagger, revealStatic, revealViewport } from '@/lib/reveal'

const desktopProjectsQuery = '(min-width: 768px)'

// The pressed fill is drawn by ViewPill instead, so it can slide between the two buttons.
const VIEW_ITEM = 'relative isolate hover:bg-muted/40 aria-pressed:bg-transparent data-[pressed]:bg-transparent data-[pressed]:hover:bg-transparent'

// Slides to the chosen view on the same timing as the cards morphing below it.
function ViewPill({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <motion.span
      layoutId="project-view-pill"
      aria-hidden="true"
      className="absolute inset-0 -z-10 rounded-[inherit] bg-muted"
      transition={reducedMotion ? { duration: 0 } : LAYOUT_SWAP}
    />
  )
}

export function ProjectsSection() {
  const reducedMotion = useReducedMotion()
  const desktopProjects = useMediaQuery(desktopProjectsQuery)
  const sectionRef = useRef<HTMLElement>(null)
  const sectionInView = useInView(sectionRef, { ...revealViewport, amount: 0.15 })
  const [projectView, setProjectView] = useState<ProjectView>('grid')
  const [hasSwitchedView, setHasSwitchedView] = useState(false)
  // The list row under the pointer, which holds the shared hover highlight.
  const [highlightedProject, setHighlightedProject] = useState<string | null>(null)
  const visibleProjectView: ProjectView = desktopProjects ? projectView : 'grid'

  function changeProjectView(nextView: string) {
    if (nextView !== 'grid' && nextView !== 'list') return
    if (nextView === projectView) return

    setHasSwitchedView(true)
    setProjectView(nextView)
  }

  return (
    <motion.section
      ref={sectionRef}
      id="projects"
      aria-labelledby="projects-heading"
      initial="hidden"
      animate={sectionInView ? 'shown' : 'hidden'}
    >
      <motion.div variants={reducedMotion ? revealFade : revealRise} className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <h2 id="projects-heading" className="font-heading text-3xl leading-[1.05] tracking-[-0.01em] sm:text-4xl"><MaskReveal>Featured Projects</MaskReveal></h2>
        <div className="flex flex-wrap items-center gap-3 sm:gap-6">
          {desktopProjects ? (
            <TooltipGroup side="top">
              {/* One label slides between the two buttons, like every other row of controls. */}
              <ToggleGroup
                aria-label="Project view"
                value={[projectView]}
                onValueChange={(values) => changeProjectView(values[0])}
                variant="outline"
                size="sm"
              >
                <Tooltip content="Grid view">
                  <ToggleGroupItem value="grid" aria-label="Grid view" className={VIEW_ITEM}>
                    {projectView === 'grid' && <ViewPill reducedMotion={reducedMotion} />}
                    <FiGrid aria-hidden="true" />
                  </ToggleGroupItem>
                </Tooltip>
                <Tooltip content="List view">
                  <ToggleGroupItem value="list" aria-label="List view" className={VIEW_ITEM}>
                    {projectView === 'list' && <ViewPill reducedMotion={reducedMotion} />}
                    <FiList aria-hidden="true" />
                  </ToggleGroupItem>
                </Tooltip>
              </ToggleGroup>
            </TooltipGroup>
          ) : null}
        </div>
      </motion.div>
      {/* Cards rise in one after another the first time the section is seen. In the list each row
          carries its own top rule, so the dividers travel with the rows and draw in once they land. */}
      <motion.div
        variants={reducedMotion ? revealFade : revealStagger}
        data-view={visibleProjectView}
        onPointerLeave={() => setHighlightedProject(null)}
        className={visibleProjectView === 'grid' ? 'grid gap-5 md:grid-cols-2' : 'isolate flex flex-col'}
      >
        {projects.map((project, index) => (
          <motion.div key={project.name} variants={reducedMotion ? revealStatic : revealItem} className={visibleProjectView === 'grid' ? 'h-full' : undefined}>
            <ProjectCard
              project={project}
              view={visibleProjectView}
              animateSwap={hasSwitchedView}
              divided={index > 0}
              highlighted={highlightedProject === project.name}
              onHighlight={() => setHighlightedProject(project.name)}
            />
          </motion.div>
        ))}
      </motion.div>
      <div className="mt-8 flex justify-center">
        <a
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 type-label text-foreground transition-colors duration-200 hover:border-portfolio-blue hover:text-portfolio-blue focus-visible:border-portfolio-blue focus-visible:text-portfolio-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          href={portfolioOwner.githubRepositoriesUrl}
          target="_blank"
          rel="noreferrer"
        >
          <span>All projects</span>
          <FiArrowUpRight aria-hidden="true" className="size-3.5" />
        </a>
      </div>
    </motion.section>
  )
}
