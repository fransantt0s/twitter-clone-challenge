import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { addUser, follow, loginAs } from '../../test/fixtures'
import { renderApp } from '../../test/render'

const main = () => within(screen.getByRole('main'))

describe('FollowListPage', () => {
  it('lists followers and switches to following tab', async () => {
    loginAs()
    follow('juan', 'ana')
    follow('ana', 'marta')
    const { user } = renderApp('/ana/followers')
    await screen.findByRole('main')

    expect(await main().findByRole('link', { name: 'Juan Pérez' })).toBeInTheDocument()
    expect(main().getByRole('link', { name: 'Followers' })).toHaveAttribute('aria-current', 'page')

    await user.click(main().getByRole('link', { name: 'Following' }))

    expect(await main().findByRole('link', { name: 'Marta Gil' })).toBeInTheDocument()
    expect(main().queryByRole('link', { name: 'Juan Pérez' })).not.toBeInTheDocument()
  })

  it('hides the follow button on my own row and follows from the list', async () => {
    loginAs()
    follow('demo', 'ana')
    follow('juan', 'ana')
    const { user } = renderApp('/ana/followers')
    await screen.findByRole('main')

    const myRow = (await main().findByRole('link', { name: 'Demo User' })).closest('li')!
    expect(within(myRow).queryByRole('button')).not.toBeInTheDocument()

    const juanRow = main().getByRole('link', { name: 'Juan Pérez' }).closest('li')!
    await user.click(within(juanRow).getByRole('button', { name: 'Follow' }))
    expect(await within(juanRow).findByRole('button', { name: 'Following' })).toBeInTheDocument()
  })

  it('loads more followers', async () => {
    loginAs()
    for (let i = 0; i < 22; i++) {
      addUser({ username: `fan${i}`, display_name: `Fan ${i}` })
      follow(`fan${i}`, 'ana')
    }
    const { user } = renderApp('/ana/followers')
    await screen.findByRole('main')
    expect(await main().findAllByRole('listitem')).toHaveLength(20)

    await user.click(main().getByRole('button', { name: 'Load more' }))

    expect(await main().findByRole('link', { name: 'Fan 21' })).toBeInTheDocument()
  })
})
