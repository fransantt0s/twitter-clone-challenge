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

describe('splitMentions', () => {
  it('splits text into plain and mention segments with the backend boundary rule', async () => {
    const { splitMentions } = await import('./mentions')

    expect(splitMentions('hola @ana y a@b.com, @juan_p!')).toEqual([
      { text: 'hola ', mention: false },
      { text: '@ana', mention: true },
      { text: ' y a@b.com, ', mention: false },
      { text: '@juan_p', mention: true },
      { text: '!', mention: false },
    ])
  })

  it('returns a single plain segment when there are no mentions', async () => {
    const { splitMentions } = await import('./mentions')

    expect(splitMentions('no mentions')).toEqual([{ text: 'no mentions', mention: false }])
    expect(splitMentions('')).toEqual([])
  })
})
