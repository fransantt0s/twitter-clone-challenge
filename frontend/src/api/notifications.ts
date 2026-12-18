import { apiFetch } from './client'
import type { CursorPage, Notification } from './types'

export const fetchNotifications = (query: string | null) =>
  apiFetch<CursorPage<Notification>>(`/notifications/${query ?? ''}`)
export const fetchUnreadCount = () => apiFetch<{ count: number }>('/notifications/unread-count/')
/** Marks read only what the user has seen: everything created at or before `upTo`
 *  (the created_at of the newest notification on screen). */
export const markAllRead = (upTo: string) =>
  apiFetch<void>('/notifications/mark-read/', { method: 'POST', body: { up_to: upTo } })
