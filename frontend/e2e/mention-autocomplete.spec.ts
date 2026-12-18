import { expect, test } from '@playwright/test'

import { logIn } from './helpers'

test('autocompletes a mention and posts it as a profile link', async ({ page }) => {
  await logIn(page)
  const composer = page.getByRole('combobox', { name: "What's happening?" })
  const stamp = Date.now()

  await composer.pressSequentially(`Coffee soon? ${stamp} @ma`)
  const suggestions = page.getByRole('listbox', { name: 'Suggested users' })
  await suggestions.getByRole('option', { name: /Marta Gil/ }).click()
  await expect(composer).toHaveValue(`Coffee soon? ${stamp} @marta `)

  // Keyboard path too: a second mention picked with Enter.
  await composer.pressSequentially('and @luc')
  await expect(suggestions.getByRole('option').first()).toContainText('@lucas')
  await composer.press('Enter')
  await expect(composer).toHaveValue(`Coffee soon? ${stamp} @marta and @lucas `)

  await page.getByRole('button', { name: 'Post' }).click()
  const card = page.getByRole('article').filter({ hasText: String(stamp) })
  await expect(card.getByRole('link', { name: '@marta' })).toHaveAttribute('href', '/marta')
  await expect(card.getByRole('link', { name: '@lucas' })).toHaveAttribute('href', '/lucas')
})
