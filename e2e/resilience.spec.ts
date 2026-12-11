import { expect, test, type Page } from '@playwright/test'

async function stubApis(page: Page) {
  await page.route('https://github-contributions-api.jogruber.de/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ contributions: [] }) }),
  )
  await page.route('**/api/visitors', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ value: 42 }) }),
  )
  await page.route('**/api/now-playing', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'idle', track: null }) }),
  )
}

test('aborting github-calendar or projects-section chunks isolates errors with useful fallbacks', async ({ page }) => {
  await stubApis(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.route(/\/assets\/github-calendar-.*\.js$/, (route) => route.abort())
  await page.route(/\/assets\/projects-section-.*\.js$/, (route) => route.abort())

  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Kritiraj' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Activity' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'View profile on GitHub' })).toHaveAttribute('href', 'https://github.com/wkkny')
  await expect(page.getByRole('heading', { name: 'Featured Projects' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Elegant/ })).toHaveAttribute('href', 'https://github.com/BrandNewDevs/Elegant')
  await expect(page.getByRole('link', { name: /Celer/ })).toHaveAttribute('href', 'https://github.com/wkkny/celer')
  await expect(page.locator('footer')).toBeVisible()
  await expect(page.locator('footer').getByRole('link', { name: 'Visit GitHub profile' })).toBeVisible()
  expect(errors).toEqual([])
})

test('aborting mail-flight in full motion still lands contact feedback without crashing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await stubApis(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route(/\/assets\/mail-flight-.*\.js$/, (route) => route.abort())

  await page.goto('/')
  await page.getByRole('button', { name: 'Email', exact: true }).click()
  await page.evaluate(() =>
    document.addEventListener(
      'click',
      (event) => {
        if ((event.target as Element | null)?.closest('a[href^="mailto:"]')) event.preventDefault()
      },
      true,
    ),
  )
  await page.getByRole('menuitem', { name: 'Mail app' }).click()

  await expect(page.getByRole('heading', { name: 'Kritiraj' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Opening app' })).toBeVisible()
  expect(errors).toEqual([])
})

test('aborting tooltip text-morph chunk still shows plain tooltip text', async ({ page }) => {
  await stubApis(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route(/\/assets\/torph-.*\.js$/, (route) => route.abort())

  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to dark mode' }).hover()
  const tooltip = page.locator('[data-slot="tooltip-content"]').filter({ hasText: 'Switch to dark mode' })
  await expect(tooltip).toBeVisible()
  expect(errors).toEqual([])
})

test('aborting email-menu chunk shows direct mailto fallback without errors', async ({ page }) => {
  await stubApis(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route(/\/assets\/email-menu-.*\.js$/, (route) => route.abort())

  await page.goto('/')
  await page.getByRole('button', { name: 'Email', exact: true }).click()
  await expect(page.getByRole('link', { name: 'kritiraj.tech@gmail.com' })).toHaveAttribute(
    'href',
    /^mailto:kritiraj\.tech@gmail\.com\?subject=/,
  )
  expect(errors).toEqual([])
})

test('aborting Cal.es chunk has no unhandled warmup rejection and falls back to a single booking navigation', async ({ page }) => {
  await stubApis(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route(/\/assets\/Cal\.es-.*\.js$/, (route) => route.abort())
  let calRequests = 0
  await page.context().route('https://cal.com/**', (route) => {
    calRequests += 1
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Cal</title><main>Book</main>' })
  })

  await page.goto('/')
  const bookLink = page.getByRole('link', { name: 'Book a call' })
  // Hover warms up Cal.es and must swallow the chunk rejection cleanly.
  await bookLink.hover()
  await page.waitForTimeout(150)
  expect(errors).toEqual([])

  // Clicking after failed warmup opens the real link once via native target="_blank".
  const popupPromise = page.waitForEvent('popup')
  await bookLink.click()
  const popup = await popupPromise
  await popup.waitForLoadState()
  expect(popup.url()).toBe('https://cal.com/imkenny/know-me')
  expect(page.url()).toMatch(/^http:\/\/127\.0\.0\.1:4173\//)
  expect(calRequests).toBe(1)
  expect(errors).toEqual([])
})

test('direct click when Cal.es aborts falls back with a single navigation and no extra popup', async ({ page }) => {
  await stubApis(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route(/\/assets\/Cal\.es-.*\.js$/, (route) => route.abort())
  let calRequests = 0
  let popups = 0
  page.on('popup', () => {
    popups += 1
  })
  await page.context().route('https://cal.com/**', (route) => {
    calRequests += 1
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Cal</title><main>Book</main>' })
  })

  await page.goto('/')
  // Dispatch click directly without hovering so warmup has not failed beforehand.
  await page.getByRole('link', { name: 'Book a call' }).dispatchEvent('click')
  await expect(page).toHaveURL('https://cal.com/imkenny/know-me')
  expect(popups).toBe(0)
  expect(calRequests).toBe(1)
  expect(errors).toEqual([])
})

test('Email trigger keeps visible label width after Escape, Copy, and reset', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await stubApis(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => {} },
    })
  })

  await page.goto('/')
  const readGrid = () =>
    page.locator('nav button[aria-haspopup="menu"] .inline-grid').evaluate((element) => ({
      text: element.textContent,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }))

  const emailButton = page.getByRole('button', { name: 'Email', exact: true })
  await expect(emailButton).toBeVisible()
  const initial = await readGrid()
  expect(initial.clientWidth).toBeGreaterThan(20)

  // Opening and pressing Escape must not collapse the label width to 0px.
  await emailButton.click()
  await expect(page.getByRole('menuitem', { name: 'Copy address' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect.poll(async () => (await readGrid()).clientWidth).toBeGreaterThan(20)

  // Copying expands to "Copied" and resets back to "Email" with real visible width.
  await emailButton.click()
  await page.getByRole('menuitem', { name: 'Copy address' }).click()
  await expect(page.getByRole('button', { name: 'Copied', exact: true })).toBeVisible()
  await expect.poll(async () => {
    const state = await readGrid()
    return state.text === 'Copied' && state.clientWidth >= state.scrollWidth && state.clientWidth > initial.clientWidth
  }).toBe(true)

  await expect(page.getByRole('button', { name: 'Email', exact: true })).toBeVisible({ timeout: 4000 })
  await expect.poll(async () => {
    const state = await readGrid()
    return state.text === 'Email' && state.clientWidth >= state.scrollWidth && state.clientWidth > 20
  }).toBe(true)
})

test('Email keyboard open from fresh load supports ArrowDown, ArrowUp, Enter, and Escape focus return', async ({ page }) => {
  await stubApis(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => {} },
    })
  })

  // 1. ArrowDown -> first item ("Copy address") focused -> Enter selects it.
  await page.goto('/')
  const emailButton = page.getByRole('button', { name: 'Email', exact: true })
  await emailButton.focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Copy address' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Copied', exact: true })).toBeVisible()

  // 2. Fresh load: ArrowUp -> last item ("Mail app") focused -> Escape returns focus to Email.
  await page.goto('/')
  await emailButton.focus()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Mail app' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(emailButton).toBeFocused()

  // 3. Fresh load: Enter -> first item ("Copy address") focused -> Escape returns focus to Email.
  await page.goto('/')
  await emailButton.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Copy address' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(emailButton).toBeFocused()
})

for (const cancel of ['Escape', 'Tab', 'outside click'] as const) {
  test(`a slow Email menu download stays closed and leaves focus alone after ${cancel}`, async ({ page }) => {
    await stubApis(page)
    let release!: () => void
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route(/\/assets\/email-menu-.*\.js$/, async (route) => {
      await held
      await route.continue()
    })

    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const emailButton = page.getByRole('button', { name: 'Email', exact: true })
    await emailButton.focus()
    await page.keyboard.press('Enter')

    if (cancel === 'outside click') await page.getByRole('heading', { name: 'Kritiraj' }).click()
    else await page.keyboard.press(cancel)

    const loaded = page.waitForResponse(/\/assets\/email-menu-.*\.js$/)
    release()
    await loaded
    await page.waitForTimeout(300)

    await expect(page.getByRole('menu')).toHaveCount(0)
    if (cancel === 'Escape') await expect(emailButton).toBeFocused()
    if (cancel === 'Tab') await expect(page.getByRole('link', { name: 'Book a call' })).toBeFocused()

    // The menu still opens normally once its code has arrived.
    await emailButton.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('menuitem', { name: 'Copy address' })).toBeFocused()
  })
}
