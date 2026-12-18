import { expect, test } from '@playwright/test'

import { apiAs, logIn } from './helpers'

test.describe('core flows as the demo user', () => {
  test.beforeEach(async ({ page }) => logIn(page))

  test('posts a tweet that appears at the top', async ({ page }) => {
    const text = `Hello from Playwright ${Date.now()}`

    await page.getByRole('combobox', { name: "What's happening?" }).fill(text)
    await page.getByRole('button', { name: 'Post' }).click()

    await expect(page.getByRole('article').first()).toContainText(text)
    await page.reload()
    await expect(page.getByRole('article').first()).toContainText(text)
  })

  test('follows a user from search and sees their tweets on home', async ({ page }) => {
    const main = page.getByRole('main')
    await page.goto('/search?q=marta')
    const row = main.getByRole('listitem').filter({ hasText: '@marta' })
    await row.getByRole('button', { name: 'Follow' }).click()
    await expect(row.getByRole('button', { name: 'Following' })).toBeVisible()

    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Home' })
      .click()

    await expect(main.getByRole('article').filter({ hasText: '@marta' }).first()).toBeVisible()
  })

  test('likes a tweet and the counter increments', async ({ page }) => {
    const card = page
      .getByRole('article')
      .filter({ has: page.getByRole('button', { name: 'Like', exact: true }) })
      .first()
    const tweetText = await card.locator('p').first().innerText()
    const target = page.getByRole('article').filter({ hasText: tweetText })
    const before = Number(
      await target.getByRole('button', { name: 'Like', exact: true }).innerText(),
    )

    await target.getByRole('button', { name: 'Like', exact: true }).click()

    await expect(target.getByRole('button', { name: 'Unlike' })).toHaveText(String(before + 1))
    await page.reload()
    await expect(
      page
        .getByRole('article')
        .filter({ hasText: tweetText })
        .getByRole('button', { name: 'Unlike' }),
    ).toHaveText(String(before + 1))
  })

  test('notifications badge clears after visiting notifications', async ({ page, baseURL }) => {
    // Arrange an unread notification: another seed user mentions the demo account.
    const ana = await apiAs(baseURL!, 'ana@flock.dev')
    const response = await ana.post('/api/tweets/', { text: `@demo ping ${Date.now()}` })
    expect(response.status()).toBe(201)
    await ana.dispose()
    await page.reload()

    const nav = page.getByRole('navigation', { name: 'Primary' })
    await expect(nav.getByRole('link', { name: /Notifications \(\d+ unread\)/ })).toBeVisible()

    await nav.getByRole('link', { name: /Notifications/ }).click()

    await expect(page.getByRole('main').getByRole('listitem').first()).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Notifications', exact: true })).toBeVisible()
  })
})
