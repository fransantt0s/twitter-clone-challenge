import { expect, test } from '@playwright/test'

import { logIn } from './helpers'

// A real 64x64 PNG, so the backend's Pillow pipeline processes an actual image.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAgElEQVR4nNXOQREAIAzAsFIfKMckEhCxB9coyNrnUiZxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEidxEufvwNQDK4ECKNkHVMwAAAAASUVORK5CYII=',
  'base64',
)

test('uploads a profile photo, shows it everywhere and previews it full size', async ({ page }) => {
  await logIn(page)
  await page.goto('/settings/profile')

  await page.getByLabel('Change photo').setInputFiles({
    name: 'me.png',
    mimeType: 'image/png',
    buffer: PNG,
  })
  await expect(page.getByRole('button', { name: 'Remove photo' })).toBeVisible()

  // The account menu now shows the photo, served by Django through the Vite /media proxy.
  const menuPhoto = page.getByRole('button', { name: 'Account menu' }).locator('img')
  await expect(menuPhoto).toHaveAttribute('src', /^\/media\/avatars\/.+\.jpg$/)
  // It actually loads (non-zero natural size); the 64px fixture is never upscaled.
  await expect
    .poll(() => menuPhoto.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(64)

  await page.goto('/demo')
  await page.getByRole('button', { name: 'View profile photo' }).click()
  const dialog = page.getByRole('dialog', { name: 'Profile photo' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  // Clean up so other tests and re-runs see the initials again.
  await page.goto('/settings/profile')
  await page.getByRole('button', { name: 'Remove photo' }).click()
  await expect(page.getByText('No photo yet')).toBeVisible()
})
