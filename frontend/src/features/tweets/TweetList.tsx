import type { UseInfiniteQueryResult } from '@tanstack/react-query'
import { useEffect, useRef, type ReactNode } from 'react'

import { Button } from '../../components/Button'
import { Spinner } from '../../components/Spinner'
import type { FeedData } from './feedCache'
import { TweetCard } from './TweetCard'

interface TweetListProps {
  feed: UseInfiniteQueryResult<FeedData>
  empty: ReactNode
}

export function TweetList({ feed, empty }: TweetListProps) {
  const sentinel = useRef<HTMLDivElement>(null)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed

  useEffect(() => {
    const node = sentinel.current
    if (!node || !hasNextPage || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage()
      },
      { rootMargin: '400px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  if (feed.isPending) return <Spinner label="Loading tweets" />
  if (feed.isError) {
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-fg-secondary">
        <p>Couldn't load tweets.</p>
        <Button variant="outline" onClick={() => void feed.refetch()}>
          Retry
        </Button>
      </div>
    )
  }

  const tweets = feed.data.pages.flatMap((page) => page.results)
  if (tweets.length === 0) return <>{empty}</>

  return (
    <div>
      {tweets.map((tweet) => (
        <TweetCard key={tweet.id} tweet={tweet} />
      ))}
      <div ref={sentinel} />
      {isFetchingNextPage && <Spinner label="Loading more tweets" />}
      {hasNextPage && !isFetchingNextPage && (
        <div className="flex justify-center p-4">
          <Button variant="ghost" onClick={() => void fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
    </div>
  )
}
