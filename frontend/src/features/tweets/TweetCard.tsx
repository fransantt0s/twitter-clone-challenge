import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { deleteTweet, likeTweet, unlikeTweet } from '../../api/tweets'
import type { Tweet } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { HeartIcon, TrashIcon } from '../../components/icons'
import { linkifyMentions } from '../../lib/mentions'
import { relativeTime } from '../../lib/time'
import { removeTweetFromFeeds, updateTweetInFeeds } from './feedCache'

export function TweetCard({ tweet }: { tweet: Tweet }) {
  const queryClient = useQueryClient()
  const profileUrl = `/${tweet.author.username}`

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
    <article className="flex gap-3 border-b border-slate-200 px-4 py-3 transition-colors hover:bg-slate-50">
      <Link to={profileUrl} tabIndex={-1} className="shrink-0">
        <Avatar user={tweet.author} />
      </Link>
      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-baseline gap-x-1 text-sm">
          <Link to={profileUrl} className="truncate font-bold hover:underline">
            {tweet.author.display_name}
          </Link>
          <span className="truncate text-slate-500">@{tweet.author.username}</span>
          <span aria-hidden="true" className="text-slate-500">
            ·
          </span>
          <time dateTime={tweet.created_at} className="text-slate-500">
            {relativeTime(tweet.created_at)}
          </time>
        </header>
        <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-snug">
          {linkifyMentions(tweet.text)}
        </p>
        <footer className="mt-2 flex items-center gap-6 text-sm text-slate-500">
          <button
            type="button"
            aria-label={tweet.liked_by_me ? 'Unlike' : 'Like'}
            aria-pressed={tweet.liked_by_me}
            disabled={like.isPending}
            onClick={() => like.mutate(tweet.liked_by_me)}
            className={`-ml-2 flex items-center gap-1 rounded-full p-2 transition-colors hover:bg-rose-50 hover:text-rose-600 ${
              tweet.liked_by_me ? 'text-rose-600' : ''
            }`}
          >
            <HeartIcon filled={tweet.liked_by_me} />
            <span>{tweet.like_count}</span>
          </button>
          {tweet.is_own && (
            <button
              type="button"
              aria-label="Delete tweet"
              disabled={remove.isPending}
              onClick={handleDelete}
              className="rounded-full p-2 transition-colors hover:bg-red-50 hover:text-red-600"
            >
              <TrashIcon />
            </button>
          )}
        </footer>
      </div>
    </article>
  )
}
