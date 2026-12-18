import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { createTweet } from '../../api/tweets'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { fieldErrors } from '../../lib/errors'
import { TWEET_MAX_LENGTH, tweetLength } from '../../lib/tweetLength'
import { useAuth } from '../auth/useAuth'
import { homeFeedKey, prependToFeed, userFeedKey } from './feedCache'

export function ComposeBox({ autoFocus = false }: { autoFocus?: boolean }) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const textareaId = useId()
  const textarea = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')

  useEffect(() => {
    if (autoFocus) textarea.current?.focus()
  }, [autoFocus])

  const post = useMutation({
    mutationFn: () => createTweet(text),
    onSuccess: (tweet) => {
      setText('')
      prependToFeed(queryClient, homeFeedKey, tweet)
      prependToFeed(queryClient, userFeedKey(tweet.author.username), tweet)
      void queryClient.invalidateQueries({ queryKey: ['profile'] })
    },
  })

  const remaining = TWEET_MAX_LENGTH - tweetLength(text)
  const canPost = text.trim().length > 0 && remaining >= 0 && !post.isPending
  const error = post.error ? Object.values(fieldErrors(post.error))[0] : null

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (canPost) post.mutate()
  }

  if (!user) return null

  return (
    <form onSubmit={handleSubmit} className="flex gap-3 border-b border-slate-200 px-4 py-3">
      <Avatar user={user} />
      <div className="min-w-0 flex-1">
        <label htmlFor={textareaId} className="sr-only">
          What's happening?
        </label>
        <textarea
          id={textareaId}
          ref={textarea}
          rows={2}
          placeholder="What's happening?"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="w-full resize-none border-0 bg-transparent py-2 text-lg outline-none placeholder:text-slate-500"
        />
        {error && (
          <p role="alert" className="mb-2 text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-2">
          <span
            aria-live="polite"
            className={`text-sm tabular-nums ${remaining < 0 ? 'font-bold text-red-600' : remaining <= 20 ? 'text-amber-600' : 'text-slate-500'}`}
          >
            {remaining}
          </span>
          <Button type="submit" disabled={!canPost}>
            Post
          </Button>
        </div>
      </div>
    </form>
  )
}
