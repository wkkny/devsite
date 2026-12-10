import { motion } from 'motion/react'
import { FaXTwitter } from 'react-icons/fa6'
import { FiDownload, FiFileText, FiGithub, FiLinkedin } from 'react-icons/fi'

import { Tooltip, TooltipGroup } from '@/components/tooltip'
import { portfolioOwner } from '@/data'
import { LAYOUT_SWAP } from '@/lib/ease'
import { PHONE_QUERY, useMediaQuery, useReducedMotion } from '@/lib/media'

// Icon buttons, so the footer stays quiet and echoes the hero's pills. Each opens in a new tab;
// the résumé goes straight to the PDF here, while the hero's pill opens the in-page viewer.
const profileLinks = [
  { label: 'Follow on X', href: portfolioOwner.xUrl, Icon: FaXTwitter },
  { label: 'Visit GitHub profile', href: portfolioOwner.githubUrl, Icon: FiGithub },
  { label: 'Visit LinkedIn profile', href: portfolioOwner.linkedinUrl, Icon: FiLinkedin },
]

export function SiteFooter() {
  const reducedMotion = useReducedMotion()
  // On a phone the résumé downloads, as it does from the hero pill; elsewhere it opens in a tab.
  const phone = useMediaQuery(PHONE_QUERY)
  const links = [
    ...profileLinks.map((link) => ({ ...link, extra: { target: '_blank', rel: 'noreferrer' } as Record<string, string> })),
    phone
      ? { label: 'Download resume', href: portfolioOwner.resumeUrl, Icon: FiDownload, extra: { download: portfolioOwner.resumeFileName } as Record<string, string> }
      : { label: 'Open resume', href: portfolioOwner.resumeUrl, Icon: FiFileText, extra: { target: '_blank', rel: 'noreferrer' } as Record<string, string> },
  ]

  // Glides with the projects when switching between grid and list changes their height.
  return (
    <motion.footer
      layout="position"
      transition={{ layout: reducedMotion ? { duration: 0 } : LAYOUT_SWAP }}
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border py-6 type-label text-muted-foreground"
    >
      <p>© {new Date().getFullYear()} {portfolioOwner.displayName}</p>
      <nav aria-label="Footer links">
        <ul className="flex items-center gap-2">
          <TooltipGroup side="top">
            {links.map(({ label, href, Icon, extra }) => (
              <li key={label}>
                <Tooltip content={label}>
                  <a
                    aria-label={label}
                    className="inline-grid size-8 place-items-center rounded-lg border border-border bg-background text-muted-foreground press hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    href={href}
                    {...extra}
                  >
                    <Icon aria-hidden="true" className="size-3.5" />
                  </a>
                </Tooltip>
              </li>
            ))}
          </TooltipGroup>
        </ul>
      </nav>
    </motion.footer>
  )
}
