import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { db, loginAs } from '../../test/fixtures'
import { renderApp } from '../../test/render'

async function openComposer() {
  loginAs()
  const utils = renderApp('/')
  const textbox = await screen.findByRole('combobox', { name: "What's happening?" })
  return { ...utils, textbox }
}

const listbox = () => screen.findByRole('listbox', { name: 'Suggested users' })

describe('@mention autocomplete', () => {
  it('suggests matching users while typing a mention', async () => {
    const { user, textbox } = await openComposer()

    await user.type(textbox, 'hola @an')

    const options = within(await listbox()).getAllByRole('option')
    expect(options[0]).toHaveTextContent('Ana Torres')
    expect(options[0]).toHaveTextContent('@ana')
    expect(textbox).toHaveAttribute('aria-expanded', 'true')
  })

  it('picks with the keyboard without submitting the tweet', async () => {
    const { user, textbox } = await openComposer()
    await user.type(textbox, 'hola @an')
    await listbox()

    // The first option is active by default (as on X); go down and back up, then pick.
    await user.keyboard('{ArrowDown}{ArrowUp}{Enter}')

    expect(textbox).toHaveValue('hola @ana ')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(db.tweets).toHaveLength(0)
    expect((textbox as HTMLTextAreaElement).selectionStart).toBe('hola @ana '.length)
  })

  it('marks the active option and wraps around with the arrows', async () => {
    const { user, textbox } = await openComposer()
    await user.type(textbox, '@a') // matches ana and marta (display name)
    const options = within(await listbox()).getAllByRole('option')

    await user.keyboard('{ArrowUp}')

    const last = options[options.length - 1]
    expect(last).toHaveAttribute('aria-selected', 'true')
    expect(textbox).toHaveAttribute('aria-activedescendant', last.id)
  })

  it('picks with a click', async () => {
    const { user, textbox } = await openComposer()
    await user.type(textbox, 'cc @ma')

    await user.click(within(await listbox()).getByRole('option', { name: /Marta Gil/ }))

    expect(textbox).toHaveValue('cc @marta ')
  })

  it('Escape closes the list', async () => {
    const { user, textbox } = await openComposer()
    await user.type(textbox, '@ju')
    await listbox()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(textbox).toHaveAttribute('aria-expanded', 'false')
  })

  it('does not open inside an email address', async () => {
    const { user, textbox } = await openComposer()

    await user.type(textbox, 'mail me at a@an')

    await new Promise((resolve) => setTimeout(resolve, 300)) // past the debounce
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})
