import { expect, test } from '@playwright/test'

test('Resume opens a viewer that draws the PDF, offers a download, and closes on Escape', async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  await page.goto('/')

  // The hero's pill opens the viewer; the footer's link goes straight to the PDF in a new tab.
  const link = page.getByRole('navigation', { name: 'Social links and contact information' }).getByRole('link', { name: 'Resume' })
  await expect(link).toHaveAttribute('href', '/Kritiraj-CV.pdf')
  await expect(page.getByRole('navigation', { name: 'Footer links' }).getByRole('link', { name: 'Resume' })).toHaveAttribute('target', '_blank')

  await link.click()

  const viewer = page.getByRole('dialog', { name: 'Resume' })
  await expect(viewer.locator('canvas').first()).toBeVisible()
  await expect(viewer.getByRole('link', { name: 'Download' })).toHaveAttribute('href', '/Kritiraj-CV.pdf')
  // The click opened the viewer in place rather than following the link.
  await expect(page).toHaveURL(/localhost|127\.0\.0\.1/)

  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
})
