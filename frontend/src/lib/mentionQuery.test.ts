import { describe, expect, it } from 'vitest'

import { activeMentionQuery, insertMention } from './mentionQuery'

const at = (text: string) => activeMentionQuery(text, text.length)

describe('activeMentionQuery', () => {
  it.each([
    ['@a', { query: 'a', start: 0 }],
    ['hola @an', { query: 'an', start: 5 }],
    ['(@juan_p', { query: 'juan_p', start: 1 }],
    ['line one\n@ma', { query: 'ma', start: 9 }],
  ])('detects the mention being typed in %j', (text, expected) => {
    expect(at(text)).toEqual(expected)
  })

  it.each([
    ['no mention here'],
    ['just @'], // nothing typed after @ yet
    ['mail me at a@b'], // email-like, same rule as the backend parser
    ['@@ana'],
    ['@ana '], // finished: a space closes it
    ['@ana.'],
    ['@' + 'x'.repeat(16)], // longer than a valid handle
  ])('ignores %j', (text) => {
    expect(at(text)).toBeNull()
  })

  it('only looks at the text before the caret', () => {
    expect(activeMentionQuery('hi @an there', 6)).toEqual({ query: 'an', start: 3 })
    expect(activeMentionQuery('hi @an there', 12)).toBeNull()
  })
})

describe('insertMention', () => {
  it('replaces the partial handle with @username and a space, caret after it', () => {
    expect(insertMention('hola @an', 5, 8, 'ana')).toEqual({ text: 'hola @ana ', caret: 10 })
  })

  it('keeps the text after the caret', () => {
    expect(insertMention('hi @an there', 3, 6, 'ana')).toEqual({
      text: 'hi @ana  there',
      caret: 8,
    })
  })
})
