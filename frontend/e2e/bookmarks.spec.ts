import { expect, test } from '@playwright/test'

import { logIn } from './helpers'

test('bookmarks a tweet from Home, finds it on Bookmarks and removes it', async ({ page }) => {
  await logIn(page)
  const main = page.getByRole('main')

  // Pick the first tweet on Home that isn't saved yet.
  const card = main
    .getByRole('article')
    .filter({ has: page.getByRole('button', { name: 'Bookmark', exact: true }) })
    .first()
  const text = await card.locator('p').first().innerText()
  await card.getByRole('button', { name: 'Bookmark', exact: true }).click()
  await expect(
    main
      .getByRole('article')
      .filter({ hasText: text })
      .getByRole('button', { name: 'Remove bookmark' }),
  ).toBeVisible()

  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Bookmarks' })
    .click()
  await expect(page).toHaveURL('/bookmarks')
  const saved = main.getByRole('article').filter({ hasText: text })
  await expect(saved).toBeVisible()

  // Survives a reload (it's stored server-side), then un-saving drops it from the list.
  await page.reload()
  await saved.getByRole('button', { name: 'Remove bookmark' }).click()
  await expect(saved).toHaveCount(0)
})
