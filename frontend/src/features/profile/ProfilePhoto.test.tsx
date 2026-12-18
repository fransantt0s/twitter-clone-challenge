import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { db, loginAs, samplePhoto } from '../../test/fixtures'
import { api } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const pngFile = () => new File(['fake-png-bytes'], 'me.png', { type: 'image/png' })

async function openEditProfile() {
  loginAs()
  const utils = renderApp('/settings/profile')
  const main = within(await screen.findByRole('main'))
  return { ...utils, main }
}

describe('profile photo upload (Edit profile)', () => {
  it('uploads a photo and shows it in the account menu', async () => {
    const { user, main } = await openEditProfile()

    await user.upload(main.getByLabelText('Change photo'), pngFile())

    expect(await main.findByRole('button', { name: 'Remove photo' })).toBeInTheDocument()
    const menuButton = screen.getByRole('button', { name: 'Account menu' })
    expect(menuButton.querySelector('img')).toHaveAttribute('src', samplePhoto.avatar_url)
  })

  it('shows the API error for an invalid file', async () => {
    server.use(
      http.put(api('/auth/me/avatar/'), () =>
        HttpResponse.json({ avatar: ['Profile photos must be 2 MB or smaller.'] }, { status: 400 }),
      ),
    )
    const { user, main } = await openEditProfile()

    await user.upload(main.getByLabelText('Change photo'), pngFile())

    expect(await main.findByRole('alert')).toHaveTextContent(
      'Profile photos must be 2 MB or smaller.',
    )
  })

  it('removes the photo and falls back to initials', async () => {
    loginAs({ ...db.users[0], email: 'demo@flock.dev', ...samplePhoto })
    db.users[0] = { ...db.users[0], ...samplePhoto }
    const { user } = renderApp('/settings/profile')
    const main = within(await screen.findByRole('main'))

    await user.click(await main.findByRole('button', { name: 'Remove photo' }))

    expect(await main.findByText('No photo yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Account menu' }).querySelector('img')).toBeNull()
  })
})

describe('profile photo preview', () => {
  async function openProfileWithPhoto() {
    loginAs()
    db.users[1] = { ...db.users[1], ...samplePhoto } // ana
    const utils = renderApp('/ana')
    const main = within(await screen.findByRole('main'))
    const trigger = await main.findByRole('button', { name: 'View profile photo' })
    return { ...utils, trigger }
  }

  it('opens the large photo in a dialog', async () => {
    const { user, trigger } = await openProfileWithPhoto()

    await user.click(trigger)

    const dialog = screen.getByRole('dialog', { name: 'Profile photo' })
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', samplePhoto.avatar_large_url)
    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus()
  })

  it('closes with Escape and returns focus to the photo', async () => {
    const { user, trigger } = await openProfileWithPhoto()
    await user.click(trigger)

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('closes with the Close button and by clicking the backdrop', async () => {
    const { user, trigger } = await openProfileWithPhoto()

    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(trigger)
    await user.click(screen.getByTestId('photo-preview-backdrop'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('does not offer a preview when the user has no photo', async () => {
    loginAs()
    renderApp('/ana')
    const main = within(await screen.findByRole('main'))

    await main.findByRole('heading', { name: 'Ana Torres', level: 1 })
    expect(main.queryByRole('button', { name: 'View profile photo' })).not.toBeInTheDocument()
  })
})
