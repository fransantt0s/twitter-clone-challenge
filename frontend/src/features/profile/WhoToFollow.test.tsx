import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { follow, loginAs } from '../../test/fixtures'
import { renderApp } from '../../test/render'

describe('WhoToFollow', () => {
  it('suggests users I do not follow and lets me follow them', async () => {
    loginAs()
    follow('demo', 'juan')
    const { user } = renderApp('/')

    const card = within(await screen.findByRole('complementary', { name: 'Who to follow' }))
    expect(await card.findByRole('link', { name: 'Ana Torres' })).toBeInTheDocument()
    expect(card.queryByRole('link', { name: 'Juan Pérez' })).not.toBeInTheDocument()

    const anaRow = card.getByRole('link', { name: 'Ana Torres' }).closest('li')!
    await user.click(within(anaRow).getByRole('button', { name: 'Follow' }))

    expect(await within(anaRow).findByRole('button', { name: 'Following' })).toBeInTheDocument()
  })
})
