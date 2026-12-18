import { describe, expect, it } from 'vitest'

import { uniqueBy } from './uniqueBy'

describe('uniqueBy', () => {
  it('keeps the first occurrence of each key, in order', () => {
    const rows = [{ id: 1 }, { id: 2 }, { id: 1 }, { id: 3 }, { id: 2 }]

    expect(uniqueBy(rows, (row) => row.id)).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }])
  })
})
