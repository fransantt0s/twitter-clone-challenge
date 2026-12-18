import type { Me, Notification, Profile, Tweet, UserListItem, UserSummary } from '../api/types'

/** Users without a profile photo (the default; the UI shows initials). */
export const noPhoto = { avatar_url: null, avatar_large_url: null }

export const sampleTweetImage = { url: '/media/tweets/sample.jpg', width: 1200, height: 800 }

export const samplePhoto = {
  avatar_url: '/media/avatars/thumb.jpg',
  avatar_large_url: '/media/avatars/large.jpg',
}

export const demoUser: Me = {
  ...noPhoto,
  username: 'demo',
  email: 'demo@flock.dev',
  display_name: 'Demo User',
  bio: 'Kicking the tyres on Flock.',
}

export const ana: UserSummary = { ...noPhoto, username: 'ana', display_name: 'Ana Torres' }

export interface UserRecord extends UserSummary {
  bio: string
  date_joined: string
}

const baseUsers = (): UserRecord[] => [
  { ...demoUser, date_joined: '2026-01-15T10:00:00Z' },
  { ...ana, bio: 'Frontend engineer.', date_joined: '2025-03-02T10:00:00Z' },
  {
    ...noPhoto,
    username: 'juan',
    display_name: 'Juan Pérez',
    bio: 'Postgres fan.',
    date_joined: '2025-05-20T10:00:00Z',
  },
  {
    ...noPhoto,
    username: 'marta',
    display_name: 'Marta Gil',
    bio: 'Photographer.',
    date_joined: '2025-07-01T10:00:00Z',
  },
]

/** In-memory backend state shared by the default MSW handlers. Reset before every test. */
export const db: {
  me: Me | null
  tweets: Tweet[]
  users: UserRecord[]
  follows: { follower: string; following: string }[]
  notifications: Notification[]
  /** Tweet ids the logged-in user saved, most recently saved first. */
  bookmarks: number[]
  failLikes: boolean
  failBookmarks: boolean
} = {
  me: null,
  tweets: [],
  users: baseUsers(),
  follows: [],
  notifications: [],
  bookmarks: [],
  failLikes: false,
  failBookmarks: false,
}

let nextId = 1

export function resetDb(): void {
  db.me = null
  db.tweets = []
  db.users = baseUsers()
  db.follows = []
  db.notifications = []
  db.bookmarks = []
  db.failLikes = false
  db.failBookmarks = false
  nextId = 1
}

export const isFollowing = (follower: string, following: string) =>
  db.follows.some((f) => f.follower === follower && f.following === following)

export function follow(follower: string, following: string): void {
  if (!isFollowing(follower, following)) db.follows.push({ follower, following })
}

export function addUser(user: Partial<UserRecord> & { username: string }): UserRecord {
  const record: UserRecord = {
    ...noPhoto,
    display_name: user.username,
    bio: '',
    date_joined: '2026-01-01T00:00:00Z',
    ...user,
  }
  db.users.push(record)
  return record
}

export function toListItem(user: UserRecord): UserListItem {
  return {
    username: user.username,
    display_name: user.display_name,
    bio: user.bio,
    avatar_url: user.avatar_url,
    avatar_large_url: user.avatar_large_url,
    is_following: isFollowing(db.me?.username ?? '', user.username),
  }
}

export function toProfile(user: UserRecord): Profile {
  const me = db.me?.username ?? ''
  return {
    username: user.username,
    display_name: user.display_name,
    bio: user.bio,
    date_joined: user.date_joined,
    avatar_url: user.avatar_url,
    avatar_large_url: user.avatar_large_url,
    follower_count: db.follows.filter((f) => f.following === user.username).length,
    following_count: db.follows.filter((f) => f.follower === user.username).length,
    tweet_count: db.tweets.filter((t) => t.author.username === user.username).length,
    is_following: isFollowing(me, user.username),
    is_me: me === user.username,
  }
}

export function loginAs(me: Me = demoUser): Me {
  db.me = me
  return me
}

/** Build a tweet; `minutesAgo` controls ordering (newest first in feeds). */
export function makeTweet(overrides: Partial<Tweet> & { minutesAgo?: number } = {}): Tweet {
  const { minutesAgo = 0, ...rest } = overrides
  const id = nextId++
  return {
    id,
    text: `Tweet number ${id}`,
    created_at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    author: ana,
    image: null,
    like_count: 0,
    liked_by_me: false,
    bookmarked_by_me: false,
    is_own: false,
    ...rest,
  }
}

export function seedTweets(count: number, overrides: Partial<Tweet> = {}): Tweet[] {
  const tweets = Array.from({ length: count }, (_, i) => makeTweet({ minutesAgo: i, ...overrides }))
  db.tweets.push(...tweets)
  return tweets
}

export function addNotification(overrides: Partial<Notification> = {}): Notification {
  const notification: Notification = {
    id: nextId++,
    verb: 'follow',
    actor: ana,
    tweet: null,
    created_at: new Date().toISOString(),
    read: false,
    ...overrides,
  }
  db.notifications.unshift(notification)
  return notification
}
