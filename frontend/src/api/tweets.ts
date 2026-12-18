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
export const createTweet = (text: string) =>
  apiFetch<Tweet>('/tweets/', { method: 'POST', body: { text } })
export const deleteTweet = (id: number) => apiFetch<void>(`/tweets/${id}/`, { method: 'DELETE' })
export const likeTweet = (id: number) =>
  apiFetch<LikeState>(`/tweets/${id}/like/`, { method: 'POST' })
export const unlikeTweet = (id: number) =>
  apiFetch<LikeState>(`/tweets/${id}/like/`, { method: 'DELETE' })
