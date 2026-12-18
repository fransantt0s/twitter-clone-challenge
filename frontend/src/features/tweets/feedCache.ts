import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/react-query'

import type { CursorPage, Tweet } from '../../api/types'

export type FeedData = InfiniteData<CursorPage<Tweet>>

/** Every tweet feed lives under this prefix so cache updates can reach all of them. */
export const FEED_KEY = ['feed'] as const
export const homeFeedKey = ['feed', 'home'] as const
export const userFeedKey = (username: string) => ['feed', 'user', username.toLowerCase()] as const
export const bookmarksFeedKey = ['feed', 'bookmarks'] as const

function mapFeeds(queryClient: QueryClient, fn: (tweets: Tweet[]) => Tweet[]) {
  queryClient.setQueriesData<FeedData>({ queryKey: FEED_KEY }, (data) =>
    data
      ? { ...data, pages: data.pages.map((page) => ({ ...page, results: fn(page.results) })) }
      : data,
  )
}

export function updateTweetInFeeds(queryClient: QueryClient, id: number, patch: Partial<Tweet>) {
  mapFeeds(queryClient, (tweets) => tweets.map((t) => (t.id === id ? { ...t, ...patch } : t)))
}

export function removeTweetFromFeeds(queryClient: QueryClient, id: number) {
  mapFeeds(queryClient, (tweets) => tweets.filter((t) => t.id !== id))
}

export function prependToFeed(queryClient: QueryClient, key: QueryKey, tweet: Tweet) {
  queryClient.setQueryData<FeedData>(key, (data) => {
    if (!data || data.pages.length === 0) return data
    const [first, ...rest] = data.pages
    return { ...data, pages: [{ ...first, results: [tweet, ...first.results] }, ...rest] }
  })
}

/** Drop a tweet from one specific feed (e.g. Bookmarks after un-saving it). */
export function removeTweetFromFeed(queryClient: QueryClient, key: QueryKey, id: number) {
  queryClient.setQueryData<FeedData>(key, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            results: page.results.filter((t) => t.id !== id),
          })),
        }
      : data,
  )
}
