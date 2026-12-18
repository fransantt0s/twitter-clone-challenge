import { screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { loginAs } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { PrimaryNav } from './PrimaryNav'

describe('AppLayout', () => {
  it('renders primary navigation with accessible links', async () => {
    loginAs()
    renderApp('/')

    const nav = await screen.findByRole('navigation', { name: 'Primary' })
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
    expect(within(nav).getByRole('link', { name: 'Search' })).toHaveAttribute('href', '/search')
    expect(within(nav).getByRole('link', { name: /Notifications/ })).toHaveAttribute(
      'href',
      '/notifications',
    )
    expect(within(nav).getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/demo')
  })

  it('marks current route with aria-current', async () => {
    loginAs()
    renderApp('/')

    const nav = await screen.findByRole('navigation', { name: 'Primary' })
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Search' })).not.toHaveAttribute('aria-current')
  })

  it('opens the account menu with the username and edit link', async () => {
    loginAs()
    const { user } = renderApp('/')

    await user.click(await screen.findByRole('button', { name: 'Account menu' }))

    const menu = screen.getByRole('dialog', { name: 'Account options' })
    expect(within(menu).getByText('@demo')).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: 'Edit profile' })).toHaveAttribute(
      'href',
      '/settings/profile',
    )
  })
})

describe('PrimaryNav badge', () => {
  const renderNav = (unreadCount: number) =>
    render(
      <MemoryRouter>
        <PrimaryNav username="demo" unreadCount={unreadCount} />
      </MemoryRouter>,
    )

  it('shows notification badge count', () => {
    renderNav(3)
    expect(screen.getByRole('link', { name: 'Notifications (3 unread)' })).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('caps the badge at 9+', () => {
    renderNav(42)
    expect(screen.getByText('9+')).toBeInTheDocument()
  })

  it('hides the badge when there is nothing unread', () => {
    renderNav(0)
    expect(screen.getByRole('link', { name: 'Notifications' })).toBeInTheDocument()
  })
})
