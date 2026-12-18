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

  // The picked mention is already blue in the composer (live highlight backdrop).
  const highlighted = page.getByTestId('composer-highlight').locator('[data-mention]')
  await expect(highlighted).toHaveText('@marta')
  await expect(highlighted).toHaveCSS('color', 'rgb(29, 155, 240)') // brand-500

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
