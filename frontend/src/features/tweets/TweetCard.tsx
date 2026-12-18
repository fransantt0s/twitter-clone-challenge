import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  bookmarkTweet,
  deleteTweet,
  likeTweet,
  unbookmarkTweet,
  unlikeTweet,
} from '../../api/tweets'
import type { Tweet } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { BookmarkIcon, HeartIcon, TrashIcon } from '../../components/icons'
import { PhotoPreview } from '../../components/PhotoPreview'
import { linkifyMentions } from '../../lib/mentions'
import { relativeTime } from '../../lib/time'
import {
  bookmarksFeedKey,
  removeTweetFromFeed,
  removeTweetFromFeeds,
  updateTweetInFeeds,
} from './feedCache'

export function TweetCard({ tweet }: { tweet: Tweet }) {
  const queryClient = useQueryClient()
  const profileUrl = `/${tweet.author.username}`
  const [imageOpen, setImageOpen] = useState(false)
  const closeImage = useCallback(() => setImageOpen(false), [])

  const like = useMutation({
    mutationFn: (liked: boolean) => (liked ? unlikeTweet(tweet.id) : likeTweet(tweet.id)),
    onMutate: (liked: boolean) => {
      const previous = { like_count: tweet.like_count, liked_by_me: tweet.liked_by_me }
      updateTweetInFeeds(queryClient, tweet.id, {
        liked_by_me: !liked,
        like_count: tweet.like_count + (liked ? -1 : 1),
      })
      return previous
    },
    onError: (_error, _liked, previous) => {
      if (previous) updateTweetInFeeds(queryClient, tweet.id, previous)
    },
    onSuccess: (state) => updateTweetInFeeds(queryClient, tweet.id, state),
  })

  const bookmark = useMutation({
    mutationFn: (saved: boolean) => (saved ? unbookmarkTweet(tweet.id) : bookmarkTweet(tweet.id)),
    onMutate: (saved: boolean) =>
      updateTweetInFeeds(queryClient, tweet.id, { bookmarked_by_me: !saved }),
    onError: (_error, saved) =>
      updateTweetInFeeds(queryClient, tweet.id, { bookmarked_by_me: saved }),
    onSuccess: ({ bookmarked_by_me }) => {
      if (bookmarked_by_me) {
        void queryClient.invalidateQueries({ queryKey: bookmarksFeedKey })
      } else {
        removeTweetFromFeed(queryClient, bookmarksFeedKey, tweet.id)
      }
    },
  })

  const remove = useMutation({
    mutationFn: () => deleteTweet(tweet.id),
    onSuccess: () => {
      removeTweetFromFeeds(queryClient, tweet.id)
      void queryClient.invalidateQueries({ queryKey: ['profile'] })
    },
  })

  function handleDelete() {
    if (window.confirm('Delete this tweet? This cannot be undone.')) remove.mutate()
  }

  return (
    <article className="flex gap-3 border-b border-line px-4 py-3 transition-colors hover:bg-muted">
      <Link to={profileUrl} tabIndex={-1} className="shrink-0">
        <Avatar user={tweet.author} />
      </Link>
      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-baseline gap-x-1 text-sm">
          <Link to={profileUrl} className="truncate font-bold hover:underline">
            {tweet.author.display_name}
          </Link>
          <span className="truncate text-fg-muted">@{tweet.author.username}</span>
          <span aria-hidden="true" className="text-fg-muted">
            ·
          </span>
          <time dateTime={tweet.created_at} className="text-fg-muted">
            {relativeTime(tweet.created_at)}
          </time>
        </header>
        {tweet.text && (
          <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-snug">
            {linkifyMentions(tweet.text)}
          </p>
        )}
        {tweet.image && (
          <button
            type="button"
            aria-label="View image"
            onClick={() => setImageOpen(true)}
            className="mt-2 block w-full overflow-hidden rounded-2xl border border-line focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            <img
              src={tweet.image.url}
              alt={`Image attached by @${tweet.author.username}`}
              width={tweet.image.width}
              height={tweet.image.height}
              loading="lazy"
              className="h-auto max-h-[32rem] w-full bg-subtle object-cover"
            />
          </button>
        )}
        <footer className="mt-2 flex items-center gap-6 text-sm text-fg-muted">
          <button
            type="button"
            aria-label={tweet.liked_by_me ? 'Unlike' : 'Like'}
            aria-pressed={tweet.liked_by_me}
            disabled={like.isPending}
            onClick={() => like.mutate(tweet.liked_by_me)}
            className={`-ml-2 flex items-center gap-1 rounded-full p-2 transition-colors hover:bg-rose-500/10 hover:text-rose-600 ${
              tweet.liked_by_me ? 'text-rose-600' : ''
            }`}
          >
            <HeartIcon filled={tweet.liked_by_me} />
            <span>{tweet.like_count}</span>
          </button>
          <button
            type="button"
            aria-label={tweet.bookmarked_by_me ? 'Remove bookmark' : 'Bookmark'}
            aria-pressed={tweet.bookmarked_by_me}
            disabled={bookmark.isPending}
            onClick={() => bookmark.mutate(tweet.bookmarked_by_me)}
            className={`rounded-full p-2 transition-colors hover:bg-brand-500/10 hover:text-brand-600 ${
              tweet.bookmarked_by_me ? 'text-brand-600' : ''
            }`}
          >
            <BookmarkIcon filled={tweet.bookmarked_by_me} />
          </button>
          {tweet.is_own && (
            <button
              type="button"
              aria-label="Delete tweet"
              disabled={remove.isPending}
              onClick={handleDelete}
              className="rounded-full p-2 transition-colors hover:bg-red-500/10 hover:text-danger"
            >
              <TrashIcon />
            </button>
          )}
        </footer>
      </div>
      {imageOpen && tweet.image && (
        <PhotoPreview src={tweet.image.url} label="Image" shape="rect" onClose={closeImage} />
      )}
    </article>
  )
}
