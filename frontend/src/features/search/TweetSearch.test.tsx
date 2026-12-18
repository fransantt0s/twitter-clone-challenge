import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { db, loginAs, makeTweet } from '../../test/fixtures'
import { renderApp } from '../../test/render'

function seedSearchableTweets() {
  db.tweets.push(
    makeTweet({ text: 'Trying a new coffee place downtown' }),
    makeTweet({ text: 'Coffee is a fruit, technically' }),
    makeTweet({ text: 'Tea people unite' }),
  )
}

async function openSearch(route: string) {
  loginAs()
  seedSearchableTweets()
  const utils = renderApp(route)
  const main = within(await screen.findByRole('main'))
  return { ...utils, main }
}

describe('tweet search tab', () => {
  it('offers People (default) and Tweets tabs', async () => {
    const { main } = await openSearch('/search?q=coffee')

    const tabs = within(main.getByRole('tablist', { name: 'Search results' }))
    expect(tabs.getByRole('tab', { name: 'People' })).toHaveAttribute('aria-selected', 'true')
    expect(tabs.getByRole('tab', { name: 'Tweets' })).toHaveAttribute('aria-selected', 'false')
  })

  it('switching to Tweets shows tweets containing the word', async () => {
    const { user, main } = await openSearch('/search?q=coffee')

    await user.click(main.getByRole('tab', { name: 'Tweets' }))

    const articles = await main.findAllByRole('article')
    expect(articles).toHaveLength(2)
    expect(main.queryByText('Tea people unite')).not.toBeInTheDocument()
    expect(main.getByRole('tab', { name: 'Tweets' })).toHaveAttribute('aria-selected', 'true')
  })

  it('opens the Tweets tab straight from the URL', async () => {
    const { main } = await openSearch('/search?q=tea&tab=tweets')

    expect(await main.findByText('Tea people unite')).toBeInTheDocument()
  })

  it('typing a new query updates the tweet results', async () => {
    const { user, main } = await openSearch('/search?tab=tweets')
    expect(main.getByText('Search tweets by their words')).toBeInTheDocument()

    await user.type(main.getByRole('searchbox', { name: 'Search' }), 'fruit')

    expect(await main.findByText('Coffee is a fruit, technically')).toBeInTheDocument()
  })

  it('shows a no-results message', async () => {
    const { main } = await openSearch('/search?q=kombucha&tab=tweets')

    expect(await main.findByText('No tweets found for “kombucha”')).toBeInTheDocument()
  })
})
