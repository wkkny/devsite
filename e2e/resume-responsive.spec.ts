import { devices, expect, test, type Page } from '@playwright/test'

// Chromium stands in for every engine; each device's viewport, pixel ratio and touch input are
// what matters here, not its browser.
const viewports = [
  { name: 'iPhone SE', ...devices['iPhone SE'] },
  { name: 'iPhone 14 Pro Max', ...devices['iPhone 14 Pro Max'] },
  { name: 'Pixel 7', ...devices['Pixel 7'] },
  { name: 'Galaxy S9+', ...devices['Galaxy S9+'] },
  { name: 'iPad Mini', ...devices['iPad Mini'] },
  { name: 'iPad Pro 11', ...devices['iPad Pro 11'] },
  { name: 'iPad Pro 11 landscape', ...devices['iPad Pro 11 landscape'] },
  { name: 'Laptop 1280', viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
  { name: 'Desktop 1920', viewport: { width: 1920, height: 1080 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
]

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
}

for (const { name, viewport, isMobile, hasTouch, deviceScaleFactor } of viewports) {
  test.describe(name, () => {
    test.use({ viewport, isMobile, hasTouch, deviceScaleFactor })

    test('footer links fit; phones download the résumé, larger ones get a viewer inside the screen', async ({ page }, testInfo) => {
      await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
      await page.goto('/')

      // Footer: every icon button is on screen, at least a thumb wide, with nothing spilling sideways.
      const footerLinks = page.getByRole('navigation', { name: 'Footer links' }).getByRole('link')
      await footerLinks.last().scrollIntoViewIfNeeded()
      await expect(footerLinks).toHaveCount(4)
      for (const link of await footerLinks.all()) {
        const box = (await link.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
        expect(box.width).toBeGreaterThanOrEqual(32)
      }
      await noHorizontalScroll(page)
      await page.screenshot({ path: testInfo.outputPath('footer.png') })

      await page.evaluate(() => window.scrollTo(0, 0))
      const heroResume = page.getByRole('navigation', { name: 'Social links and contact information' }).getByRole('link', { name: 'Resume' })

      // Phones get no viewer: both résumé links download the PDF straight away.
      if (hasTouch && viewport.width < 640) {
        await expect(heroResume).toHaveAttribute('download', 'Kritiraj-CV.pdf')
        await expect(footerLinks.last()).toHaveAttribute('download', 'Kritiraj-CV.pdf')
        const [download] = await Promise.all([page.waitForEvent('download'), heroResume.click()])
        expect(download.suggestedFilename()).toBe('Kritiraj-CV.pdf')
        await expect(page.getByRole('dialog')).toHaveCount(0)
        return
      }

      // Viewer: opens from the hero pill, draws the page, and keeps its header actions reachable.
      await heroResume.click()
      const viewer = page.getByRole('dialog', { name: 'Resume' })
      await expect(viewer.locator('canvas').first()).toBeVisible()
      // Reduced motion shortens the fade; wait for the popup to settle before measuring it.
      await expect(viewer).toHaveCSS('opacity', '1')

      const popup = (await viewer.boundingBox())!
      expect(popup.x).toBeGreaterThanOrEqual(0)
      expect(popup.y).toBeGreaterThanOrEqual(0)
      expect(popup.x + popup.width).toBeLessThanOrEqual(viewport.width)
      expect(popup.y + popup.height).toBeLessThanOrEqual(viewport.height)

      for (const action of [viewer.getByRole('link', { name: 'Open in new tab' }), viewer.getByRole('link', { name: 'Download' }), viewer.getByRole('button', { name: 'Close résumé' })]) {
        const box = (await action.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(popup.x)
        expect(box.x + box.width).toBeLessThanOrEqual(popup.x + popup.width)
        expect(box.height).toBeGreaterThanOrEqual(32)
      }
      // The sheet is drawn at the container's width, not wider.
      const canvas = (await viewer.locator('canvas').first().boundingBox())!
      expect(canvas.x + canvas.width).toBeLessThanOrEqual(popup.x + popup.width)
      await noHorizontalScroll(page)
      await page.screenshot({ path: testInfo.outputPath('viewer.png') })

      await page.getByRole('button', { name: 'Close résumé' }).click()
      await expect(viewer).toBeHidden()
    })
  })
}
