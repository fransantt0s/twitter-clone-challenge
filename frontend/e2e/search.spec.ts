import { expect, test } from '@playwright/test'

import { logIn } from './helpers'

test.describe('search', () => {
  test.beforeEach(async ({ page }) => logIn(page))

  test('finds tweets by a word from the Tweets tab', async ({ page }) => {
    await page.goto('/search')
    const main = page.getByRole('main')

    await main.getByRole('searchbox', { name: 'Search' }).fill('coffee')
    await main.getByRole('tab', { name: 'Tweets' }).click()

    await expect(page).toHaveURL(/tab=tweets/)
    await expect(main.getByRole('article').filter({ hasText: 'third coffee' })).toBeVisible()
    // Whole words only: no result is missing the word.
    for (const text of await main.getByRole('article').locator('p').allInnerTexts()) {
      expect(text.toLowerCase()).toMatch(/\bcoffee\b/)
    }
  })

  test('supports exact phrases and still finds people on the People tab', async ({ page }) => {
    await page.goto('/search?q=%22golden%20hour%22&tab=tweets')
    const main = page.getByRole('main')
    await expect(main.getByRole('article')).toHaveCount(1)
    await expect(main.getByRole('article')).toContainText('Golden hour on the harbour')

    await main.getByRole('searchbox', { name: 'Search' }).fill('marta')
    await main.getByRole('tab', { name: 'People' }).click()
    await expect(main.getByRole('link', { name: 'Marta Gil' })).toBeVisible()
  })
})
