import { apiFetch } from './client'
import type { Notification, Page } from './types'

export const fetchNotifications = (query: string | null) =>
  apiFetch<Page<Notification>>(`/notifications/${query ?? ''}`)
export const fetchUnreadCount = () => apiFetch<{ count: number }>('/notifications/unread-count/')
export const markAllRead = () => apiFetch<void>('/notifications/mark-read/', { method: 'POST' })
