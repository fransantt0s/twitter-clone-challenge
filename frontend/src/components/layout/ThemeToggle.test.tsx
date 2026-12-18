import { act, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { THEME_STORAGE_KEY } from '../../lib/theme'
import { loginAs } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { setSystemDarkMode } from '../../test/setup'

async function openThemeOptions() {
  loginAs()
  const utils = renderApp('/')
  await utils.user.click(await screen.findByRole('button', { name: 'Account menu' }))
  const group = within(screen.getByRole('radiogroup', { name: 'Theme' }))
  return { ...utils, group }
}

describe('theme selector in the account menu', () => {
  it('defaults to System and follows the OS preference live', async () => {
    const { group } = await openThemeOptions()

    expect(group.getByRole('radio', { name: 'System' })).toBeChecked()
    expect(document.documentElement).not.toHaveClass('dark')

    act(() => setSystemDarkMode(true))

    expect(document.documentElement).toHaveClass('dark')
  })

  it('choosing Dark applies it immediately and remembers it', async () => {
    const { user, group } = await openThemeOptions()

    await user.click(group.getByRole('radio', { name: 'Dark' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })

  it('an explicit Light choice ignores a dark OS', async () => {
    const { user, group } = await openThemeOptions()
    act(() => setSystemDarkMode(true))

    await user.click(group.getByRole('radio', { name: 'Light' }))

    expect(document.documentElement).not.toHaveClass('dark')
  })

  it('restores the stored preference on load', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    loginAs()
    renderApp('/')

    await screen.findByRole('button', { name: 'Account menu' })
    expect(document.documentElement).toHaveClass('dark')
  })
})
