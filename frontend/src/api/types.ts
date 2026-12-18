export interface UserSummary {
  username: string
  display_name: string
  /** 96px profile photo, or null to show initials. */
  avatar_url: string | null
  /** 800px profile photo for the profile header and the preview. */
  avatar_large_url: string | null
}

export interface Me extends UserSummary {
  email: string
  bio: string
}

export interface UserListItem extends UserSummary {
  bio: string
  is_following: boolean
}

export interface Profile extends UserSummary {
  bio: string
  date_joined: string
  follower_count: number
  following_count: number
  tweet_count: number
  is_following: boolean
  is_me: boolean
}

export interface TweetImage {
  url: string
  width: number
  height: number
}

export interface Tweet {
  id: number
  text: string
  created_at: string
  author: UserSummary
  image: TweetImage | null
  like_count: number
  liked_by_me: boolean
  /** Private: only ever true for the viewer who saved it. */
  bookmarked_by_me: boolean
  is_own: boolean
}

export type NotificationVerb = 'follow' | 'like' | 'mention'

export interface Notification {
  id: number
  verb: NotificationVerb
  actor: UserSummary
  tweet: { id: number; text: string } | null
  created_at: string
  read: boolean
}

export interface CursorPage<T> {
  next: string | null
  previous: string | null
  results: T[]
}

export interface Page<T> extends CursorPage<T> {
  count: number
}

/** DRF validation error shape: field -> messages, or a top-level `detail`. */
export type FieldErrors = Record<string, string[] | string>
