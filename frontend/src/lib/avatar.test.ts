import { describe, expect, it } from 'vitest'

import { AVATAR_COLORS, avatarColor, initials } from './avatar'

describe('avatarColor', () => {
  it('is deterministic per username', () => {
    expect(avatarColor('demo')).toBe(avatarColor('demo'))
  })

  it('always returns a palette colour', () => {
    for (const name of ['a', 'ana', 'juan_perez', 'zzzzzzzzzzzzzzz']) {
      expect(AVATAR_COLORS).toContain(avatarColor(name))
    }
  })

  it('spreads different usernames across the palette', () => {
    const colours = new Set(['ana', 'juan', 'marta', 'lucas', 'sofia', 'diego'].map(avatarColor))
    expect(colours.size).toBeGreaterThan(2)
  })
})

describe('initials', () => {
  it('uses first and last word', () => {
    expect(initials('Ana María López')).toBe('AL')
  })

  it('handles a single word', () => {
    expect(initials('ana')).toBe('A')
  })

  it('ignores extra whitespace and falls back for empty names', () => {
    expect(initials('  juan   perez ')).toBe('JP')
    expect(initials('   ')).toBe('?')
  })
})
