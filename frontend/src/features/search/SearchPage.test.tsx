import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { addUser, loginAs } from '../../test/fixtures'
import { renderApp } from '../../test/render'

async function openSearch(route = '/search') {
  loginAs()
  const utils = renderApp(route)
  const main = within(await screen.findByRole('main'))
  return { ...utils, main, input: await main.findByRole('searchbox', { name: 'Search users' }) }
}

describe('SearchPage', () => {
  it('prompts before searching', async () => {
    const { main } = await openSearch()

    expect(main.getByText('Search people by name or @username')).toBeInTheDocument()
  })

  it('searches users by name and shows results', async () => {
    const { user, main, input } = await openSearch()

    await user.type(input, 'pér')

    expect(await main.findByRole('link', { name: 'Juan Pérez' })).toBeInTheDocument()
    expect(main.queryByRole('link', { name: 'Ana Torres' })).not.toBeInTheDocument()
  })

  it('reads initial query from URL', async () => {
    const { main, input } = await openSearch('/search?q=marta')

    expect(input).toHaveValue('marta')
    expect(await main.findByRole('link', { name: 'Marta Gil' })).toBeInTheDocument()
  })

  it('shows no results message', async () => {
    const { user, main, input } = await openSearch()

    await user.type(input, 'zzz')

    expect(await main.findByText('No users found for “zzz”')).toBeInTheDocument()
  })

  it('follow from results updates button', async () => {
    const { user, main } = await openSearch('/search?q=ana')

    const row = (await main.findByRole('link', { name: 'Ana Torres' })).closest('li')!
    await user.click(within(row).getByRole('button', { name: 'Follow' }))

    expect(await within(row).findByRole('button', { name: 'Following' })).toBeInTheDocument()
  })

  it('loads more results', async () => {
    for (let i = 0; i < 22; i++) addUser({ username: `bird${i}`, display_name: `Bird ${i}` })
    const { user, main } = await openSearch('/search?q=bird')
    expect(await main.findAllByRole('listitem')).toHaveLength(20)

    await user.click(main.getByRole('button', { name: 'Load more' }))

    expect(await main.findByRole('link', { name: 'Bird 21' })).toBeInTheDocument()
  })
})

describe('sidebar search box', () => {
  it('navigates to the search page', async () => {
    loginAs()
    const { user } = renderApp('/')

    await user.type(await screen.findByRole('searchbox', { name: 'Search Flock' }), 'juan{enter}')

    const main = within(await screen.findByRole('main'))
    expect(await main.findByRole('link', { name: 'Juan Pérez' })).toBeInTheDocument()
  })
})
