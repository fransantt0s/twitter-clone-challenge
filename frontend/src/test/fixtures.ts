import type { Me, Tweet, UserSummary } from '../api/types'

export const demoUser: Me = {
  username: 'demo',
  email: 'demo@flock.dev',
  display_name: 'Demo User',
  bio: 'Kicking the tyres on Flock.',
}

export const ana: UserSummary = { username: 'ana', display_name: 'Ana Torres' }

/** In-memory backend state shared by the default MSW handlers. Reset before every test. */
export const db: { me: Me | null; tweets: Tweet[]; failLikes: boolean } = {
  me: null,
  tweets: [],
  failLikes: false,
}

let nextId = 1

export function resetDb(): void {
  db.me = null
  db.tweets = []
  db.failLikes = false
  nextId = 1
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
    like_count: 0,
    liked_by_me: false,
    is_own: false,
    ...rest,
  }
}

export function seedTweets(count: number, overrides: Partial<Tweet> = {}): Tweet[] {
  const tweets = Array.from({ length: count }, (_, i) => makeTweet({ minutesAgo: i, ...overrides }))
  db.tweets.push(...tweets)
  return tweets
}
