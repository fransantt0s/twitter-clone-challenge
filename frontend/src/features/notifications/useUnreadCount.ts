import { useQuery } from '@tanstack/react-query'

import { fetchUnreadCount } from '../../api/notifications'

export const UNREAD_POLL_INTERVAL_MS = 30_000
export const unreadCountKey = ['notifications', 'unread-count'] as const

/** Unread notification count, polled every 30 s (see spec 07: polling over push). */
export function useUnreadCount(enabled: boolean): number {
  const { data } = useQuery({
    queryKey: unreadCountKey,
    queryFn: fetchUnreadCount,
    refetchInterval: UNREAD_POLL_INTERVAL_MS,
    enabled,
  })
  return data?.count ?? 0
}
