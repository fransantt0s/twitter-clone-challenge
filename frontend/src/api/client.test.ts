import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { api } from '../test/handlers'
import { server } from '../test/server'
import { ApiError, apiFetch, setUnauthorizedHandler } from './client'
import { nextQuery } from '../lib/pagination'

describe('apiFetch', () => {
  afterEach(() => setUnauthorizedHandler(null))

  it('sends CSRF header on POST', async () => {
    document.cookie = 'csrftoken=abc123; path=/'
    let header: string | null = null
    server.use(
      http.post(api('/echo/'), ({ request }) => {
        header = request.headers.get('X-CSRFToken')
        return HttpResponse.json({ ok: true })
      }),
    )

    await apiFetch('/echo/', { method: 'POST', body: { a: 1 } })

    expect(header).toBe('abc123')
  })

  it('sends a JSON body and parses the JSON response', async () => {
    server.use(
      http.post(api('/echo/'), async ({ request }) => HttpResponse.json(await request.json())),
    )

    await expect(apiFetch('/echo/', { method: 'POST', body: { a: 1 } })).resolves.toEqual({ a: 1 })
  })

  it('throws ApiError with status and data', async () => {
    server.use(
      http.get(api('/broken/'), () => HttpResponse.json({ text: ['bad'] }, { status: 400 })),
    )

    const error = await apiFetch('/broken/').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(400)
    expect((error as ApiError).data).toEqual({ text: ['bad'] })
  })

  it('invokes unauthorized handler on 401', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    server.use(http.get(api('/private/'), () => HttpResponse.json({}, { status: 401 })))

    await expect(apiFetch('/private/')).rejects.toBeInstanceOf(ApiError)
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })

  it('returns undefined for 204', async () => {
    server.use(http.delete(api('/thing/'), () => new HttpResponse(null, { status: 204 })))

    await expect(apiFetch('/thing/', { method: 'DELETE' })).resolves.toBeUndefined()
  })
})

describe('nextQuery', () => {
  it('extracts the query string from a DRF next link', () => {
    expect(nextQuery('http://backend:8000/api/timeline/?cursor=abc')).toBe('?cursor=abc')
    expect(nextQuery('http://x/api/users/?page=2&q=an')).toBe('?page=2&q=an')
  })

  it('returns null when there is no next page', () => {
    expect(nextQuery(null)).toBeNull()
  })
})
