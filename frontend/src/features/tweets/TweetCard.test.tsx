import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { db, demoUser, loginAs, makeTweet } from '../../test/fixtures'
import { renderApp } from '../../test/render'

async function renderWithTweet(overrides = {}) {
  loginAs()
  const tweet = makeTweet({ text: 'Card under test', ...overrides })
  db.tweets.push(tweet)
  const utils = renderApp('/')
  const card = (await screen.findByText('Card under test')).closest('article')!
  return { ...utils, card: within(card), tweet }
}

describe('TweetCard', () => {
  it('shows author, handle and links to the profile', async () => {
    const { card } = await renderWithTweet()

    expect(card.getByRole('link', { name: 'Ana Torres' })).toHaveAttribute('href', '/ana')
    expect(card.getByText('@ana')).toBeInTheDocument()
  })

  it('toggles like optimistically and updates count', async () => {
    const { user, card } = await renderWithTweet({ like_count: 4 })

    await user.click(card.getByRole('button', { name: 'Like' }))

    const unlike = card.getByRole('button', { name: 'Unlike' })
    expect(unlike).toHaveAttribute('aria-pressed', 'true')
    expect(unlike).toHaveTextContent('5')

    await user.click(unlike)
    expect(await card.findByRole('button', { name: 'Like' })).toHaveTextContent('4')
  })

  it('rolls back like on server error', async () => {
    const { user, card } = await renderWithTweet({ like_count: 2 })
    db.failLikes = true

    await user.click(card.getByRole('button', { name: 'Like' }))

    const like = await card.findByRole('button', { name: 'Like' })
    expect(like).toHaveAttribute('aria-pressed', 'false')
    expect(like).toHaveTextContent('2')
  })

  it('deletes own tweet after confirm', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { user, card } = await renderWithTweet({
      is_own: true,
      author: { username: demoUser.username, display_name: demoUser.display_name },
    })

    await user.click(card.getByRole('button', { name: 'Delete tweet' }))

    expect(await screen.findByText('Your timeline is empty')).toBeInTheDocument()
    expect(db.tweets).toHaveLength(0)
  })

  it('keeps the tweet when delete is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { user, card } = await renderWithTweet({ is_own: true })

    await user.click(card.getByRole('button', { name: 'Delete tweet' }))

    expect(screen.getByText('Card under test')).toBeInTheDocument()
    expect(db.tweets).toHaveLength(1)
  })

  it("does not show delete for others' tweets", async () => {
    const { card } = await renderWithTweet()

    expect(card.queryByRole('button', { name: 'Delete tweet' })).not.toBeInTheDocument()
  })
})
