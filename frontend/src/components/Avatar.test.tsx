import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { noPhoto, samplePhoto } from '../test/fixtures'
import { Avatar } from './Avatar'

const ana = { username: 'ana', display_name: 'Ana Torres' }

describe('Avatar', () => {
  it('shows initials when there is no photo', () => {
    const { container } = render(<Avatar user={{ ...ana, ...noPhoto }} />)

    expect(container).toHaveTextContent('AT')
    expect(container.querySelector('img')).toBeNull()
  })

  it('shows the thumbnail photo when there is one', () => {
    const { container } = render(<Avatar user={{ ...ana, ...samplePhoto }} />)

    expect(container.querySelector('img')).toHaveAttribute('src', samplePhoto.avatar_url)
    expect(container).not.toHaveTextContent('AT')
  })

  it('uses the large rendition for the large size', () => {
    const { container } = render(<Avatar user={{ ...ana, ...samplePhoto }} size="lg" />)

    expect(container.querySelector('img')).toHaveAttribute('src', samplePhoto.avatar_large_url)
  })

  it('falls back to initials when the image fails to load', () => {
    const { container } = render(<Avatar user={{ ...ana, ...samplePhoto }} />)

    fireEvent.error(container.querySelector('img')!)

    expect(screen.getByText('AT')).toBeInTheDocument()
  })
})
