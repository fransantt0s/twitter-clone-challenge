import { expect, test } from '@playwright/test'

import { DEMO, logIn, logOut } from './helpers'

test.describe('authentication', () => {
  test('register, logout and log back in', async ({ page }) => {
    const id = Date.now().toString(36).slice(-8)
    const email = `e2e_${id}@example.com`
    const password = 'a-strong-passphrase'

    await page.goto('/register')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Username').fill(`e2e_${id}`)
    await page.getByLabel('Display name').fill('E2E Tester')
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Sign up' }).click()

    await expect(page).toHaveURL('/')
    await expect(page.getByText('Your timeline is empty')).toBeVisible()

    await logOut(page)
    await expect(page).toHaveURL('/login')

    await logIn(page, email, password)
    await expect(page).toHaveURL('/')
  })

  test('login fails with wrong password', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Email').fill(DEMO.email)
    await page.getByLabel('Password').fill('not-the-password')
    await page.getByRole('button', { name: 'Log in' }).click()

    await expect(page.getByRole('alert')).toHaveText('Invalid email or password.')
    await expect(page).toHaveURL('/login')
  })

  test('protected route redirects to login and back', async ({ page }) => {
    await page.goto('/notifications')
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()

    await page.getByLabel('Email').fill(DEMO.email)
    await page.getByLabel('Password').fill(DEMO.password)
    await page.getByRole('button', { name: 'Log in' }).click()

    await expect(page).toHaveURL('/notifications')
  })

  test('session survives a page reload', async ({ page }) => {
    await logIn(page)
    await page.reload()
    await expect(page.getByRole('combobox', { name: "What's happening?" })).toBeVisible()
  })
})
