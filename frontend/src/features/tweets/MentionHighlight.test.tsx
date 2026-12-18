import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { loginAs } from '../../test/fixtures'
import { renderApp } from '../../test/render'

async function typeInComposer(text: string) {
  loginAs()
  const { user } = renderApp('/')
  const composer = await screen.findByRole('combobox', { name: "What's happening?" })
  await user.type(composer, text)
  return { composer, backdrop: screen.getByTestId('composer-highlight') }
}

describe('live @mention highlighting in the composer', () => {
  it('highlights mentions only, leaving emails plain and the value untouched', async () => {
    const { composer, backdrop } = await typeInComposer('hola @ana y a@b.com')

    const highlighted = [...backdrop.querySelectorAll('[data-mention]')].map((el) => el.textContent)
    expect(highlighted).toEqual(['@ana'])
    expect(backdrop).toHaveTextContent('hola @ana y a@b.com')
    expect(composer).toHaveValue('hola @ana y a@b.com')
  })

  it('is hidden from assistive technology', async () => {
    const { backdrop } = await typeInComposer('@ana')

    expect(backdrop).toHaveAttribute('aria-hidden', 'true')
  })

  it('keeps a trailing newline so the backdrop stays aligned', async () => {
    const { backdrop } = await typeInComposer('@ana{Shift>}{Enter}{/Shift}')

    // A lone trailing "\n" collapses in layout; the backdrop pads it so line counts match.
    expect(backdrop.textContent?.endsWith('\n\u200b')).toBe(true)
  })
})
