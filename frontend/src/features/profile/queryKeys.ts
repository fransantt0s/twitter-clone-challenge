export const profileKey = (username: string) => ['profile', username.toLowerCase()] as const
export const followListKey = (username: string, kind: 'followers' | 'following') =>
  ['users', 'follow-list', username.toLowerCase(), kind] as const
export const suggestionsKey = ['users', 'suggestions'] as const
