import { describe, expect, it } from 'vitest'

import { relativeTime } from './time'

const now = new Date('2026-12-18T12:00:00Z')
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()
const MIN = 60_000

describe('relativeTime', () => {
  it.each([
    [ago(10_000), 'now'],
    [ago(5 * MIN), '5m'],
    [ago(3 * 60 * MIN), '3h'],
    [ago(2 * 24 * 60 * MIN), '2d'],
  ])('formats %s as %s', (iso, expected) => {
    expect(relativeTime(iso, now)).toBe(expected)
  })

  it('shows month and day after a week', () => {
    expect(relativeTime('2026-12-03T10:00:00Z', now)).toBe('Dec 3')
  })

  it('includes the year for older dates', () => {
    expect(relativeTime('2025-06-01T10:00:00Z', now)).toBe('Jun 1, 2025')
  })

  it('treats future timestamps (clock skew) as now', () => {
    expect(relativeTime(ago(-30_000), now)).toBe('now')
  })
})
