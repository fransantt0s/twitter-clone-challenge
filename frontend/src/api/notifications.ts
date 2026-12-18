import { apiFetch } from './client'
import type { CursorPage, Notification } from './types'

export const fetchNotifications = (query: string | null) =>
  apiFetch<CursorPage<Notification>>(`/notifications/${query ?? ''}`)
export const fetchUnreadCount = () => apiFetch<{ count: number }>('/notifications/unread-count/')
/** Marks read only what the user has seen: everything up to and including `upToId`. */
export const markAllRead = (upToId: number) =>
  apiFetch<void>('/notifications/mark-read/', { method: 'POST', body: { up_to_id: upToId } })
