import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { follow, loginAs, makeTweet, db, ana } from '../../test/fixtures'
import { renderApp } from '../../test/render'

const main = () => within(screen.getByRole('main'))

describe('ProfilePage', () => {
  it('shows profile header with counts', async () => {
    loginAs()
    follow('juan', 'ana')
    follow('marta', 'ana')
    follow('ana', 'juan')
    db.tweets.push(makeTweet({ text: 'Ana writes things', author: ana }))
    renderApp('/ana')
    await screen.findByRole('main')

    expect(await main().findByRole('heading', { name: 'Ana Torres', level: 1 })).toBeInTheDocument()
    expect(main().getByText('Frontend engineer.')).toBeInTheDocument()
    expect(main().getByRole('link', { name: '2 Followers' })).toHaveAttribute(
      'href',
      '/ana/followers',
    )
    expect(main().getByRole('link', { name: '1 Following' })).toHaveAttribute(
      'href',
      '/ana/following',
    )
    expect(main().getByText('Joined March 2025')).toBeInTheDocument()
    expect(await main().findByText('Ana writes things')).toBeInTheDocument()
  })

  it('follows a user and updates follower count', async () => {
    loginAs()
    const { user } = renderApp('/ana')
    await screen.findByRole('main')

    await user.click(await main().findByRole('button', { name: 'Follow' }))

    const button = await main().findByRole('button', { name: 'Following' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(await main().findByRole('link', { name: '1 Followers' })).toBeInTheDocument()
  })

  it('unfollows a user', async () => {
    loginAs()
    follow('demo', 'ana')
    const { user } = renderApp('/ana')
    await screen.findByRole('main')

    await user.click(await main().findByRole('button', { name: 'Following' }))

    expect(await main().findByRole('button', { name: 'Follow' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(await main().findByRole('link', { name: '0 Followers' })).toBeInTheDocument()
  })

  it('shows edit link on own profile and no follow button', async () => {
    loginAs()
    renderApp('/demo')
    await screen.findByRole('main')

    expect(await main().findByRole('link', { name: 'Edit profile' })).toHaveAttribute(
      'href',
      '/settings/profile',
    )
    expect(main().queryByRole('button', { name: /Follow/ })).not.toBeInTheDocument()
  })

  it('shows not-found message for unknown user', async () => {
    loginAs()
    renderApp('/ghost_user')
    await screen.findByRole('main')

    expect(await main().findByText("This account doesn't exist")).toBeInTheDocument()
  })
})
