import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { db, loginAs, makeTweet, seedTweets } from '../../test/fixtures'
import { renderApp } from '../../test/render'

const cardFor = async (text: string) => within((await screen.findByText(text)).closest('article')!)

describe('bookmark toggle on tweet cards', () => {
  it('bookmarks optimistically and can undo', async () => {
    loginAs()
    seedTweets(1)
    const { user } = renderApp('/')
    const card = await cardFor('Tweet number 1')

    await user.click(card.getByRole('button', { name: 'Bookmark' }))

    const saved = card.getByRole('button', { name: 'Remove bookmark' })
    expect(saved).toHaveAttribute('aria-pressed', 'true')
    expect(db.bookmarks).toEqual([1])

    await user.click(saved)
    expect(await card.findByRole('button', { name: 'Bookmark' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('rolls back when the server fails', async () => {
    loginAs()
    seedTweets(1)
    db.failBookmarks = true
    const { user } = renderApp('/')
    const card = await cardFor('Tweet number 1')

    await user.click(card.getByRole('button', { name: 'Bookmark' }))

    expect(await card.findByRole('button', { name: 'Bookmark' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })
})

describe('BookmarksPage', () => {
  it('lists what I saved, most recently saved first', async () => {
    loginAs()
    const [older, newer] = [makeTweet({ text: 'Saved first' }), makeTweet({ text: 'Saved last' })]
    db.tweets.push(older, newer)
    db.bookmarks = [newer.id, older.id]
    renderApp('/bookmarks')
    const main = within(await screen.findByRole('main'))

    expect(await main.findByRole('heading', { name: 'Bookmarks', level: 1 })).toBeInTheDocument()
    const articles = await main.findAllByRole('article')
    expect(articles.map((a) => a.textContent)).toEqual([
      expect.stringContaining('Saved last'),
      expect.stringContaining('Saved first'),
    ])
  })

  it('a bookmark made on Home shows up on the Bookmarks page', async () => {
    loginAs()
    seedTweets(2)
    const { user } = renderApp('/')
    const card = await cardFor('Tweet number 2')

    await user.click(card.getByRole('button', { name: 'Bookmark' }))
    const nav = within(screen.getByRole('navigation', { name: 'Primary' }))
    await user.click(nav.getByRole('link', { name: 'Bookmarks' }))

    const main = within(await screen.findByRole('main'))
    expect(await main.findByText('Tweet number 2')).toBeInTheDocument()
    expect(main.queryByText('Tweet number 1')).not.toBeInTheDocument()
  })

  it('removing a bookmark there takes the tweet off the list', async () => {
    loginAs()
    const tweet = makeTweet({ text: 'Read later', bookmarked_by_me: true })
    db.tweets.push(tweet)
    db.bookmarks = [tweet.id]
    const { user } = renderApp('/bookmarks')
    const card = await cardFor('Read later')

    await user.click(card.getByRole('button', { name: 'Remove bookmark' }))

    expect(await screen.findByText("You haven't saved any tweets yet")).toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    loginAs()
    renderApp('/bookmarks')

    expect(await screen.findByText("You haven't saved any tweets yet")).toBeInTheDocument()
  })

  it('is reachable from the account menu (phones have no nav item for it)', async () => {
    loginAs()
    const { user } = renderApp('/')

    await user.click(await screen.findByRole('button', { name: 'Account menu' }))

    const menu = within(screen.getByRole('dialog', { name: 'Account options' }))
    expect(menu.getByRole('link', { name: 'Bookmarks' })).toHaveAttribute('href', '/bookmarks')
  })
})
