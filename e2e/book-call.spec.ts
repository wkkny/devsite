import { expect, test } from '@playwright/test'

// Mirrors portfolioOwner.calLink in src/data.ts (which can't be imported here: it pulls in an image).
const CAL_LINK = 'imkenny/know-me'

type CalQueue = { ns?: Record<string, { q: unknown[][] }> }

test('Book a call opens the Cal.com modal with the site theme', async ({ page }) => {
  await page.route('https://app.cal.com/embed/embed.js', (route) =>
    // An empty script: the calls stay in Cal's own queue, where the test can read them.
    route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }),
  )
  await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  await page.goto('/')

  const link = page.getByRole('link', { name: 'Book a call' })
  await expect(link).toHaveAttribute('href', `https://cal.com/${CAL_LINK}`)

  await link.click()
  // Cal's booker takes a moment to boot, so the button says it's working on it. (The stubbed embed
  // never reports ready, so the spinner stays.)
  await expect(page.getByTestId('book-call-spinner')).toBeVisible()
  await expect(link).toHaveAttribute('aria-busy', 'true')

  await expect
    .poll(() =>
      page.evaluate(() =>
        // Cal queues each call's `arguments` object; turn them into plain arrays to compare.
        ((window as unknown as { Cal?: CalQueue }).Cal?.ns?.['book-call']?.q ?? []).map((args) => Array.from(args)),
      ),
    )
    .toContainEqual([
      'modal',
      { calLink: CAL_LINK, config: { layout: 'month_view', theme: 'light' } },
    ])
  // The click opened the modal in place rather than following the link.
  await expect(page).toHaveURL(/localhost|127\.0\.0\.1/)
})
