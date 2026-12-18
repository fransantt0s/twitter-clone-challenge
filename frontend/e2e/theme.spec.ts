import { expect, test } from '@playwright/test'

import { logIn } from './helpers'

const DARK_SURFACE = 'rgb(15, 20, 26)'
const LIGHT_SURFACE = 'rgb(255, 255, 255)'

const bodyBackground = (page: import('@playwright/test').Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)

test.describe('dark mode', () => {
  test('switches to Dark from the account menu and keeps it after a reload', async ({ page }) => {
    await logIn(page)
    expect(await bodyBackground(page)).toBe(LIGHT_SURFACE)

    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('radiogroup', { name: 'Theme' }).getByText('Dark').click()

    await expect(page.locator('html')).toHaveClass(/dark/)
    expect(await bodyBackground(page)).toBe(DARK_SURFACE)

    await page.reload()
    await expect(page.locator('html')).toHaveClass(/dark/)
    expect(await bodyBackground(page)).toBe(DARK_SURFACE)

    // Back to System, which follows the (light) browser setting again.
    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('radiogroup', { name: 'Theme' }).getByText('System').click()
    expect(await bodyBackground(page)).toBe(LIGHT_SURFACE)
  })

  test.describe('with the OS in dark mode', () => {
    test.use({ colorScheme: 'dark' })

    test('System follows it, even on the login page before any JS app code', async ({ page }) => {
      await page.goto('/login')
      // Applied by the inline script in index.html, so there's no light flash.
      await expect(page.locator('html')).toHaveClass(/dark/)
      expect(await bodyBackground(page)).toBe(DARK_SURFACE)
    })
  })
})
