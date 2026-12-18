import { expect, test } from '@playwright/test'

import { logIn } from './helpers'

test('bottom navigation works on a phone viewport', async ({ page }) => {
  await logIn(page)

  const nav = page.getByRole('navigation', { name: 'Primary' })
  const box = await nav.boundingBox()
  const viewport = page.viewportSize()!
  // The primary nav is a tab bar pinned to the bottom edge on phones.
  expect(box).not.toBeNull()
  expect(Math.round(box!.y + box!.height)).toBe(viewport.height)
  expect(box!.width).toBe(viewport.width)

  await nav.getByRole('link', { name: 'Search' }).click()
  await expect(page.getByRole('searchbox', { name: 'Search', exact: true })).toBeVisible()

  await nav.getByRole('link', { name: /Notifications/ }).click()
  await expect(page).toHaveURL('/notifications')

  await page.getByRole('link', { name: 'Compose tweet' }).click()
  await expect(page.getByRole('combobox', { name: "What's happening?" })).toBeFocused()

  // No horizontal scrolling on a phone.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
  expect(overflow).toBe(false)
})
