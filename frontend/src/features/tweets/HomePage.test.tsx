import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { loginAs, seedTweets } from '../../test/fixtures'
import { api } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

describe('HomePage timeline', () => {
  it('renders timeline tweets newest first', async () => {
    loginAs()
    seedTweets(3)
    renderApp('/')

    const articles = await screen.findAllByRole('article')
    expect(articles.map((a) => a.textContent)).toEqual([
      expect.stringContaining('Tweet number 1'),
      expect.stringContaining('Tweet number 2'),
      expect.stringContaining('Tweet number 3'),
    ])
  })

  it('loads the next page when requesting more', async () => {
    loginAs()
    seedTweets(25)
    const { user } = renderApp('/')
    expect(await screen.findAllByRole('article')).toHaveLength(20)

    await user.click(screen.getByRole('button', { name: 'Load more' }))

    expect(await screen.findByText('Tweet number 25')).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(25)
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
  })

  it('shows empty state with link to search', async () => {
    loginAs()
    renderApp('/')

    expect(await screen.findByText('Your timeline is empty')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Find people to follow' })).toHaveAttribute(
      'href',
      '/search',
    )
  })

  it('shows an error with retry', async () => {
    loginAs()
    server.use(http.get(api('/timeline/'), () => HttpResponse.json({}, { status: 500 })))
    renderApp('/')

    expect(await screen.findByText("Couldn't load tweets.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})
