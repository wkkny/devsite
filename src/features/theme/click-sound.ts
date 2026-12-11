import { click8bitSound } from '@/features/theme/click-8bit'
import { playSound, warmSound } from '@/features/theme/sound-engine'

export function warmClickSound() {
  warmSound(click8bitSound.dataUri)
}

export function playClickSound(playbackRate: number) {
  return playSound(click8bitSound.dataUri, {
    volume: 0.25,
    playbackRate,
  })
}
