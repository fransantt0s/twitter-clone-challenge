import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { db, loginAs } from '../../test/fixtures'
import { renderApp } from '../../test/render'

const main = () => within(screen.getByRole('main'))

describe('EditProfilePage', () => {
  it('saves bio and returns to profile', async () => {
    loginAs()
    const { user } = renderApp('/settings/profile')
    await screen.findByRole('main')

    const bio = await main().findByLabelText('Bio')
    await user.clear(bio)
    await user.type(bio, 'Brand new bio')
    await user.click(main().getByRole('button', { name: 'Save' }))

    expect(await main().findByText('Brand new bio')).toBeInTheDocument()
    expect(main().getByRole('heading', { name: 'Demo User', level: 1 })).toBeInTheDocument()
    expect(db.me?.bio).toBe('Brand new bio')
  })

  it('shows remaining bio characters', async () => {
    loginAs({ ...db.users[0], email: 'demo@flock.dev', bio: '' })
    const { user } = renderApp('/settings/profile')
    await screen.findByRole('main')

    await user.type(await main().findByLabelText('Bio'), 'Hello')

    expect(main().getByText('155')).toBeInTheDocument()
  })

  it('shows validation error from API', async () => {
    loginAs()
    const { user } = renderApp('/settings/profile')
    await screen.findByRole('main')

    const bio = await main().findByLabelText('Bio')
    await user.clear(bio)
    await user.click(bio)
    await user.paste('x'.repeat(161))
    await user.click(main().getByRole('button', { name: 'Save' }))

    expect(
      await main().findByText('Ensure this field has no more than 160 characters.'),
    ).toBeInTheDocument()
  })
})
