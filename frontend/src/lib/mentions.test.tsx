import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { linkifyMentions } from './mentions'

const renderText = (text: string) =>
  render(
    <MemoryRouter>
      <p data-testid="text">{linkifyMentions(text)}</p>
    </MemoryRouter>,
  )

describe('linkifyMentions', () => {
  it('turns @mentions into profile links', () => {
    renderText('hello @ana and @Juan_P!')

    expect(screen.getByRole('link', { name: '@ana' })).toHaveAttribute('href', '/ana')
    expect(screen.getByRole('link', { name: '@Juan_P' })).toHaveAttribute('href', '/juan_p')
    expect(screen.getByTestId('text')).toHaveTextContent('hello @ana and @Juan_P!')
  })

  it('matches the backend boundary rule for accented text (josé@ana)', () => {
    renderText('josé@ana')

    expect(screen.getByRole('link', { name: '@ana' })).toHaveAttribute('href', '/ana')
  })

  it('ignores emails and too-short handles', () => {
    renderText('mail a@b.com or ping @ab')

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
