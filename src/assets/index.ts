import profilePicture from './profile-picture.webp'
import celerIcon from './celer-icon.svg'
import elegantMark from './elegant-mark.svg'

export { profilePicture }

// Keyed by project name in src/data.ts. A project without an icon shows its two-letter mark.
export const projectIcons: Record<string, string | undefined> = {
  Elegant: elegantMark,
  Celer: celerIcon,
}
