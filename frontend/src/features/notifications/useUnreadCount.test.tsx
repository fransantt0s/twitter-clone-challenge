import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { api } from '../../test/handlers'
import { createTestQueryClient } from '../../test/render'
import { server } from '../../test/server'
import { UNREAD_POLL_INTERVAL_MS, useUnreadCount } from './useUnreadCount'

describe('useUnreadCount', () => {
  afterEach(() => vi.useRealTimers())

  it('polls every 30 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let calls = 0
    server.use(
      http.get(api('/notifications/unread-count/'), () => {
        calls += 1
        return HttpResponse.json({ count: calls })
      }),
    )
    const client = createTestQueryClient()
    const { result } = renderHook(() => useUnreadCount(true), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })

    await waitFor(() => expect(result.current).toBe(1))
    expect(UNREAD_POLL_INTERVAL_MS).toBe(30_000)

    await vi.advanceTimersByTimeAsync(30_000)

    await waitFor(() => expect(result.current).toBe(2))
  })

  it('does not fetch when disabled', async () => {
    const spy = vi.fn()
    server.use(http.get(api('/notifications/unread-count/'), spy))
    const client = createTestQueryClient()

    const { result } = renderHook(() => useUnreadCount(false), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })

    expect(result.current).toBe(0)
    expect(spy).not.toHaveBeenCalled()
  })
})
