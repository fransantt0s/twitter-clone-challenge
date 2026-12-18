import { apiFetch } from './client'
import type { CursorPage, Tweet } from './types'

export interface LikeState {
  like_count: number
  liked_by_me: boolean
}

export const fetchTimeline = (query: string | null) =>
  apiFetch<CursorPage<Tweet>>(`/timeline/${query ?? ''}`)
export const fetchUserTweets = (username: string, query: string | null) =>
  apiFetch<CursorPage<Tweet>>(`/users/${encodeURIComponent(username)}/tweets/${query ?? ''}`)
/** JSON for text-only tweets; multipart when an image is attached. */
export function createTweet(text: string, image?: File | null) {
  if (!image) return apiFetch<Tweet>('/tweets/', { method: 'POST', body: { text } })
  const form = new FormData()
  form.append('text', text)
  form.append('image', image)
  return apiFetch<Tweet>('/tweets/', { method: 'POST', body: form })
}
export const deleteTweet = (id: number) => apiFetch<void>(`/tweets/${id}/`, { method: 'DELETE' })
export const likeTweet = (id: number) =>
  apiFetch<LikeState>(`/tweets/${id}/like/`, { method: 'POST' })
export const unlikeTweet = (id: number) =>
  apiFetch<LikeState>(`/tweets/${id}/like/`, { method: 'DELETE' })

export const fetchBookmarks = (query: string | null) =>
  apiFetch<CursorPage<Tweet>>(`/bookmarks/${query ?? ''}`)
export const bookmarkTweet = (id: number) =>
  apiFetch<{ bookmarked_by_me: boolean }>(`/tweets/${id}/bookmark/`, { method: 'POST' })
export const unbookmarkTweet = (id: number) =>
  apiFetch<{ bookmarked_by_me: boolean }>(`/tweets/${id}/bookmark/`, { method: 'DELETE' })

export const searchTweets = (q: string, query: string | null) => {
  const params = new URLSearchParams(query ?? '')
  params.set('q', q)
  return apiFetch<CursorPage<Tweet>>(`/tweets/search/?${params.toString()}`)
}
