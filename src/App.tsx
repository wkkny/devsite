import { useRef } from 'react'
import { LayoutGroup, motion, useInView } from 'motion/react'

import { GitHubCalendar } from '@/components/github-calendar'
import { ProfileSection } from '@/components/portfolio/profile-section'
import { ProjectsSection } from '@/components/portfolio/projects-section'
import { SectionHeading } from '@/components/portfolio/section-heading'
import { SiteFooter } from '@/components/portfolio/site-footer'
import { TechStackSection } from '@/components/portfolio/tech-stack-section'
import { portfolioOwner } from '@/data'
import { useReducedMotion } from '@/lib/media'
import { revealFade, revealRise, revealViewport } from '@/lib/reveal'

function App() {
  const reducedMotion = useReducedMotion()
  const activityRef = useRef<HTMLElement>(null)
  const activityInView = useInView(activityRef, revealViewport)

  return (
    <div id="top" className="relative min-h-svh overflow-x-clip bg-background text-foreground">
      <div className="mx-auto w-full max-w-3xl px-6 sm:px-8">
        {/* Lets the footer glide along when the projects change height. */}
        <LayoutGroup>
          <main className="flex flex-col gap-14 pb-6 sm:gap-16 sm:pb-8">
            <ProfileSection />
            <TechStackSection />
            <motion.section
              ref={activityRef}
              id="github-activity"
              aria-labelledby="activity-heading"
              variants={reducedMotion ? revealFade : revealRise}
              initial="hidden"
              animate={activityInView ? 'shown' : 'hidden'}
            >
              <GitHubCalendar
                heading={<SectionHeading id="activity-heading">Activity</SectionHeading>}
                username={portfolioOwner.githubUsername}
                fromYear={2026}
                color="var(--portfolio-blue)"
                showProfileLink={false}
              />
            </motion.section>
            <ProjectsSection />
          </main>
          <SiteFooter />
        </LayoutGroup>
      </div>
    </div>
  )
}

export default App
