import { Component, lazy, Suspense, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { domAnimation, LayoutGroup, LazyMotion, m, useInView, type FeatureBundle } from 'motion/react'

import { ProfileSection } from '@/sections/profile-section'
import { SectionHeading } from '@/sections/section-heading'
import { SiteFooter } from '@/sections/site-footer'
import { TechStackSection } from '@/sections/tech-stack-section'
import { portfolioOwner, projects } from '@/data'
import { useReducedMotion } from '@/lib/media'
import { revealFade, revealRise, revealViewport } from '@/motion/reveal'

class SectionErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

function ActivityFallback() {
  return (
    <div className="flex flex-col gap-3">
      <SectionHeading id="activity-heading">Activity</SectionHeading>
      <p className="text-sm text-muted-foreground">
        GitHub activity is unavailable right now.{' '}
        <a
          className="text-foreground underline underline-offset-4 hover:text-portfolio-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          href={portfolioOwner.githubUrl}
          target="_blank"
          rel="noreferrer"
        >
          View profile on GitHub
        </a>
        .
      </p>
    </div>
  )
}

function ProjectsFallback() {
  return (
    <section id="projects" aria-labelledby="projects-heading">
      <div className="mb-4">
        <SectionHeading id="projects-heading">Featured Projects</SectionHeading>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {projects.map((project) => (
          <div key={project.name} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 text-sm">
            <h3 className="font-sans text-lg leading-snug font-medium tracking-[-0.015em]">
              <a
                className="text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                href={project.href}
                target="_blank"
                rel="noreferrer"
              >
                {project.name}
                <span className="sr-only"> on GitHub</span>
              </a>
            </h3>
            <p className="leading-6 text-pretty text-muted-foreground">{project.description}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex justify-center">
        <a
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 type-label text-foreground transition-colors duration-200 hover:border-portfolio-blue hover:text-portfolio-blue focus-visible:border-portfolio-blue focus-visible:text-portfolio-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          href={portfolioOwner.githubRepositoriesUrl}
          target="_blank"
          rel="noreferrer"
        >
          All projects
        </a>
      </div>
    </section>
  )
}

// Upgraded once the lazy layout-features chunk loads domMax, so both ProjectsSection and
// SiteFooter mount once with Motion's layout projection engine inside the same root LazyMotion.
let resolvedDomMax: FeatureBundle | null = null
const domMaxListeners = new Set<() => void>()
let layoutFeaturesPromise: Promise<void> | null = null

function subscribeMotionFeatures(listener: () => void) {
  domMaxListeners.add(listener)
  return () => {
    domMaxListeners.delete(listener)
  }
}

function getMotionFeatures(): FeatureBundle {
  return resolvedDomMax ?? domAnimation
}

function ensureLayoutFeatures() {
  layoutFeaturesPromise ??= import('@/motion/layout-features')
    .then((module) => {
      resolvedDomMax = module.domMax
      domMaxListeners.forEach((listener) => listener())
    })
    .catch(() => undefined)
  return layoutFeaturesPromise
}

// Below-the-fold sections load asynchronously so the hero renders without waiting on the calendar,
// text-morph library, or Motion's layout projection engine.
const GitHubCalendar = lazy(() =>
  import('@/features/github-calendar')
    .then((module) => ({ default: module.GitHubCalendar }))
    .catch(() => ({ default: ActivityFallback })),
)
const ProjectsSection = lazy(() =>
  Promise.all([import('@/sections/projects-section'), ensureLayoutFeatures()])
    .then(([sectionModule]) => ({ default: sectionModule.ProjectsSection }))
    .catch(() => ({ default: ProjectsFallback })),
)
const DeferredSiteFooter = lazy(() => ensureLayoutFeatures().then(() => ({ default: SiteFooter })))

function App() {
  const reducedMotion = useReducedMotion()
  const activityRef = useRef<HTMLElement>(null)
  const activityInView = useInView(activityRef, revealViewport)
  const motionFeatures = useSyncExternalStore(subscribeMotionFeatures, getMotionFeatures, () => domAnimation)

  return (
    <LazyMotion features={motionFeatures}>
      <div id="top" className="relative min-h-svh overflow-x-clip bg-background text-foreground">
        <div className="mx-auto w-full max-w-3xl px-6 sm:px-8">
          {/* Lets the footer glide along when the projects change height. */}
          <LayoutGroup>
            <main className="flex flex-col gap-14 pb-6 sm:gap-16 sm:pb-8">
              <ProfileSection />
              <TechStackSection />
              <m.section
                ref={activityRef}
                id="github-activity"
                aria-labelledby="activity-heading"
                variants={reducedMotion ? revealFade : revealRise}
                initial="hidden"
                animate={activityInView ? 'shown' : 'hidden'}
              >
                <SectionErrorBoundary fallback={<ActivityFallback />}>
                  <Suspense fallback={<div aria-hidden="true" className="min-h-44" />}>
                    <GitHubCalendar
                      heading={<SectionHeading id="activity-heading">Activity</SectionHeading>}
                      username={portfolioOwner.githubUsername}
                      fromYear={2026}
                      color="var(--portfolio-blue)"
                      showProfileLink={false}
                    />
                  </Suspense>
                </SectionErrorBoundary>
              </m.section>
              <SectionErrorBoundary fallback={<ProjectsFallback />}>
                <Suspense fallback={<div aria-hidden="true" className="min-h-72" />}>
                  <ProjectsSection />
                </Suspense>
              </SectionErrorBoundary>
            </main>
            <Suspense fallback={<div aria-hidden="true" className="min-h-20" />}>
              <DeferredSiteFooter />
            </Suspense>
          </LayoutGroup>
        </div>
      </div>
    </LazyMotion>
  )
}

export default App
