import { apiFetch } from './client'
import type { Page, Profile, UserListItem } from './types'

export interface FollowState {
  is_following: boolean
  follower_count: number
}

const user = (username: string) => `/users/${encodeURIComponent(username)}`

export const fetchProfile = (username: string) => apiFetch<Profile>(`${user(username)}/`)
export const followUser = (username: string) =>
  apiFetch<FollowState>(`${user(username)}/follow/`, { method: 'POST' })
export const unfollowUser = (username: string) =>
  apiFetch<FollowState>(`${user(username)}/follow/`, { method: 'DELETE' })
export const fetchFollowers = (username: string, query: string | null) =>
  apiFetch<Page<UserListItem>>(`${user(username)}/followers/${query ?? ''}`)
export const fetchFollowing = (username: string, query: string | null) =>
  apiFetch<Page<UserListItem>>(`${user(username)}/following/${query ?? ''}`)
export const searchUsers = (q: string, query: string | null) => {
  const params = new URLSearchParams(query ?? '')
  params.set('q', q)
  return apiFetch<Page<UserListItem>>(`/users/?${params.toString()}`)
}
export const fetchSuggestions = () => apiFetch<UserListItem[]>('/users/suggestions/')
