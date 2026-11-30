import { expect, test } from '@playwright/test'

// The rest of the suite runs with reduced motion; these check the full-motion paths.
test.use({ reducedMotion: 'no-preference' })

test.beforeEach(async ({ page }) => {
  await page.route('https://github-contributions-api.jogruber.de/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ contributions: [] }) }),
  )
  await page.route('**/api/visitors', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ value: 42 }) }),
  )
  await page.route('**/api/now-playing', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'idle', track: null }) }),
  )
})

test('section headings slide up into view and settle', async ({ page }) => {
  await page.goto('/')
  for (const id of ['activity-heading', 'projects-heading']) {
    const heading = page.locator(`#${id}`)
    await heading.scrollIntoViewIfNeeded()
    // the text starts clipped below its line; once revealed it rests with no offset
    await expect
      .poll(() => heading.evaluate((element) => getComputedStyle(element.querySelector('span span')!).transform))
      .toBe('none')
  }
})

test('the theme wave plays through instead of jumping to the end', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await page.waitForTimeout(120)
  const wave = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => (animation.effect as KeyframeEffect | null)?.pseudoElement === '::view-transition-new(root)')
      .map((animation) => ({ state: animation.playState, time: Number(animation.currentTime) })),
  )
  // the clip is mid-sweep, not already finished
  expect(wave.some(({ state, time }) => state !== 'finished' && time > 0 && time < 600)).toBe(true)
  await expect(page.locator('html')).toHaveClass(/dark/)
})

test('switching from full motion to reduced motion mid-session updates off-screen reveals without reload', async ({ page }) => {
  await page.goto('/')
  const heading = page.locator('#projects-heading')
  const maskStyle = () =>
    heading.evaluate((element) => {
      const style = getComputedStyle(element.querySelector('span span')!)
      return { transform: style.transform, opacity: style.opacity }
    })

  // Starts below the fold in the clipped slide-reveal hidden state
  await expect.poll(async () => (await maskStyle()).transform).not.toBe('none')

  // Flip to reduced motion without reloading: switches to the unshifted fade hidden state
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(maskStyle).toEqual({ transform: 'none', opacity: '0' })

  await heading.scrollIntoViewIfNeeded()
  await expect.poll(maskStyle).toEqual({ transform: 'none', opacity: '1' })

  // Project cards settle visibly instead of remaining stuck in their staggered hidden state
  const firstCardWrapper = page.locator('#projects [data-view] > div').first()
  await firstCardWrapper.scrollIntoViewIfNeeded()
  await expect
    .poll(() => firstCardWrapper.evaluate((element) => ({ opacity: getComputedStyle(element).opacity, transform: getComputedStyle(element).transform })))
    .toEqual({ opacity: '1', transform: 'none' })
})

test.describe('live toggle from reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('switching from reduced motion to full motion mid-session updates off-screen reveals without reload', async ({ page }) => {
    await page.goto('/')

    // Wait for the hero counter to settle under reduced motion
    const counter = page.getByLabel('42 visitors')
    await expect(counter).toContainText('42')

    const heading = page.locator('#projects-heading')
    const maskStyle = () =>
      heading.evaluate((element) => {
        const style = getComputedStyle(element.querySelector('span span')!)
        return { transform: style.transform, opacity: style.opacity }
      })

    // Below the fold under reduced motion: fade hidden state (no translateY clip)
    await expect.poll(maskStyle).toEqual({ transform: 'none', opacity: '0' })

    // Flip to full motion without reloading: heading switches to the clipped slide hidden state
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect.poll(async () => (await maskStyle()).transform).not.toBe('none')
    await expect.poll(async () => (await maskStyle()).opacity).toBe('1')

    // Already-settled visitor counter does not reset and replay from 0
    await expect(counter).toContainText('42')

    // Scrolling into view plays the slide reveal and settles to no transform
    await heading.scrollIntoViewIfNeeded()
    await expect.poll(maskStyle).toEqual({ transform: 'none', opacity: '1' })

    // Project cards and their container reveal cleanly instead of staying stuck at opacity 0
    const cardsContainer = page.locator('#projects [data-view]')
    const firstCardWrapper = cardsContainer.locator('> div').first()
    await firstCardWrapper.scrollIntoViewIfNeeded()
    await expect
      .poll(() => cardsContainer.evaluate((element) => getComputedStyle(element).opacity))
      .toBe('1')
    await expect
      .poll(() => firstCardWrapper.evaluate((element) => ({ opacity: getComputedStyle(element).opacity, transform: getComputedStyle(element).transform })))
      .toEqual({ opacity: '1', transform: 'none' })
  })
})
