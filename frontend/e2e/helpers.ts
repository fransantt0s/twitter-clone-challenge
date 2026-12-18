import { expect, request, type APIRequestContext, type Page } from '@playwright/test'

export const DEMO = { email: 'demo@flock.dev', password: 'password123' }

export async function logIn(page: Page, email = DEMO.email, password = DEMO.password) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('combobox', { name: "What's happening?" })).toBeVisible()
}

export async function logOut(page: Page) {
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
}

/** An API client logged in as a seed user, for arranging data the UI test then observes. */
export async function apiAs(baseURL: string, email: string) {
  const api: APIRequestContext = await request.newContext({ baseURL })
  await api.get('/api/auth/csrf/')
  const csrfHeader = async () => {
    const { cookies } = await api.storageState()
    return { 'X-CSRFToken': cookies.find((c) => c.name === 'csrftoken')?.value ?? '' }
  }
  const login = await api.post('/api/auth/login/', {
    data: { email, password: DEMO.password },
    headers: await csrfHeader(),
  })
  expect(login.ok()).toBe(true)
  return {
    post: async (url: string, data: unknown) =>
      api.post(url, { data, headers: await csrfHeader() }),
    dispose: () => api.dispose(),
  }
}
