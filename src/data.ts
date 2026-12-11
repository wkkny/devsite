// Keep this file free of asset imports: the build reads it from Node to generate llms.txt, index.md,
// the sitemap and the structured data (see vite/agent-files.ts). Images live in src/assets/index.ts.

export const portfolioOwner = {
  siteUrl: 'https://www.wkkny.tech',
  displayName: 'Kritiraj',
  // Other names people may search for. Used in structured data and the Markdown copy.
  alternateNames: ['Kenny', 'wkkny'],
  role: 'Software Engineer',
  bio: "I design and build simple web interfaces that feel satisfying to use. I care about the details in how they look and respond, as well as usability, speed, and accessibility. I'm looking for a software engineering internship.",
  email: 'kritiraj.tech@gmail.com',
  location: 'New Delhi',
  country: 'India',
  countryCode: 'IN',
  profilePictureAlt: "Kritiraj's profile picture",
  githubUsername: 'wkkny',
  githubUrl: 'https://github.com/wkkny',
  githubRepositoriesUrl: 'https://github.com/wkkny?tab=repositories',
  xUrl: 'https://x.com/wkknyy',
  linkedinUrl: 'https://www.linkedin.com/in/kritirajb',
  // Cal.com username/event slug for the Book a call modal.
  calLink: 'imkenny/know-me',
  visitorCounterUrl: '/api/visitors',
  // Served from public/; the viewer renders it and offers it for download.
  resumeUrl: '/Kritiraj-CV.pdf',
  resumeFileName: 'Kritiraj-CV.pdf',
} as const

export const socialLinks = [
  {
    platform: 'x',
    label: 'Follow on X',
    text: 'Follow on',
    href: portfolioOwner.xUrl,
    ariaLabel: 'Follow on X',
  },
  {
    platform: 'github',
    label: 'Visit GitHub profile',
    text: 'GitHub',
    href: portfolioOwner.githubUrl,
  },
] as const

export const projects = [
  {
    name: 'Elegant',
    mark: 'EL',
    description:
      'A macOS menu-bar app that notices when you join an online call, offers to record it, and writes a local transcript and summary with citations. You can then ask questions about the meeting.',
    stack: ['Electron', 'React', 'TypeScript', 'Swift', 'WhisperKit', 'Ollama'],
    href: 'https://github.com/BrandNewDevs/Elegant',
  },
  {
    name: 'Celer',
    mark: 'CE',
    description:
      'An unofficial native macOS desktop client for WhatsApp. It links to your account as a device and stores your chats, history, and media locally on your Mac.',
    stack: ['Rust', 'GPUI', 'WhatsApp'],
    href: 'https://github.com/wkkny/celer',
  },
] as const

export type PortfolioProject = (typeof projects)[number]

// Shown in the Tech stack marquee. Icons are referenced by their react-icons name in the component.
export const techStack = [
  { name: 'React', icon: 'SiReact', href: 'https://react.dev' },
  { name: 'TypeScript', icon: 'SiTypescript', href: 'https://www.typescriptlang.org' },
  { name: 'Electron', icon: 'SiElectron', href: 'https://www.electronjs.org' },
  { name: 'Swift', icon: 'SiSwift', href: 'https://www.swift.org' },
  { name: 'FastAPI', icon: 'SiFastapi', href: 'https://fastapi.tiangolo.com' },
  { name: 'Ollama', icon: 'SiOllama', href: 'https://ollama.com' },
  { name: 'Tailwind CSS', icon: 'SiTailwindcss', href: 'https://tailwindcss.com' },
  { name: 'Vite', icon: 'SiVite', href: 'https://vite.dev' },
] as const
