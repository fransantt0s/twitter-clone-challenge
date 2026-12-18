import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { loginAs, seedTweets } from '../../test/fixtures'
import { api } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

async function setup() {
  loginAs()
  const utils = renderApp('/')
  const textbox = await screen.findByRole('combobox', { name: "What's happening?" })
  return { ...utils, textbox, post: () => screen.getByRole('button', { name: 'Post' }) }
}

describe('ComposeBox', () => {
  it('disables Post when empty or whitespace', async () => {
    const { user, textbox, post } = await setup()
    expect(post()).toBeDisabled()

    await user.type(textbox, '   ')

    expect(post()).toBeDisabled()
  })

  it('shows remaining characters', async () => {
    const { user, textbox } = await setup()

    await user.type(textbox, 'Hello')

    expect(screen.getByText('275')).toBeInTheDocument()
  })

  it('counts emoji as one character', async () => {
    const { user, textbox, post } = await setup()

    await user.click(textbox)
    await user.paste('😀'.repeat(280))
    expect(screen.getByText('0')).toBeInTheDocument()
    expect(post()).toBeEnabled()

    await user.paste('😀')
    expect(screen.getByText('-1')).toBeInTheDocument()
    expect(post()).toBeDisabled()
  })

  it('creates a tweet and shows it at the top of the timeline', async () => {
    seedTweets(3)
    const { user, textbox, post } = await setup()
    await screen.findByText('Tweet number 1')

    await user.type(textbox, 'Hello Flock, hi @ana')
    await user.click(post())

    const articles = await screen.findAllByRole('article')
    expect(within(articles[0]).getByText(/Hello Flock, hi/)).toBeInTheDocument()
    expect(textbox).toHaveValue('')
  })

  it('shows the new tweet on my cached profile without waiting for a refetch', async () => {
    loginAs()
    const { user } = renderApp('/demo')
    expect(await screen.findByText('No tweets yet.')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Home' }))
    await user.type(await screen.findByRole('combobox', { name: "What's happening?" }), 'Fresh one')
    await user.click(screen.getByRole('button', { name: 'Post' }))
    await screen.findByRole('article')
    await user.click(screen.getByRole('link', { name: 'Profile' }))

    expect(await screen.findByText('Fresh one')).toBeInTheDocument()
  })

  it('shows server error', async () => {
    server.use(
      http.post(api('/tweets/'), () =>
        HttpResponse.json({ text: ['Something is off.'] }, { status: 400 }),
      ),
    )
    const { user, textbox, post } = await setup()

    await user.type(textbox, 'will fail')
    await user.click(post())

    expect(await screen.findByRole('alert')).toHaveTextContent('Something is off.')
  })

  it('focuses the composer when opened from the mobile compose button', async () => {
    loginAs()
    renderApp('/?compose=1')

    const textbox = await screen.findByRole('combobox', { name: "What's happening?" })
    await waitFor(() => expect(textbox).toHaveFocus())
  })
})
