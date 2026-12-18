import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useState, type ChangeEvent, type FormEvent } from 'react'

import { createTweet } from '../../api/tweets'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { ImageIcon } from '../../components/icons'
import { fieldErrors } from '../../lib/errors'
import { TWEET_MAX_LENGTH, tweetLength } from '../../lib/tweetLength'
import { useAuth } from '../auth/useAuth'
import { homeFeedKey, prependToFeed, userFeedKey } from './feedCache'

export function ComposeBox({ autoFocus = false }: { autoFocus?: boolean }) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const textareaId = useId()
  const imageInputId = useId()
  const [text, setText] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)

  useEffect(() => {
    if (!image) return setImagePreview(null)
    const url = URL.createObjectURL(image)
    setImagePreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  const post = useMutation({
    mutationFn: () => createTweet(text, image),
    onSuccess: (tweet) => {
      setText('')
      setImage(null)
      prependToFeed(queryClient, homeFeedKey, tweet)
      prependToFeed(queryClient, userFeedKey(tweet.author.username), tweet)
      void queryClient.invalidateQueries({ queryKey: ['profile'] })
    },
  })

  const remaining = TWEET_MAX_LENGTH - tweetLength(text)
  // A tweet needs text or an image (or both); text must fit in 280 either way.
  const canPost = (text.trim().length > 0 || image !== null) && remaining >= 0 && !post.isPending
  const error = post.error ? Object.values(fieldErrors(post.error))[0] : null

  function handlePickImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // picking the same file again still fires onChange
    if (file) {
      post.reset()
      setImage(file)
    }
  }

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
          // Focus during mount (not in an effect), so it can't race with what renders next.
          autoFocus={autoFocus}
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
        {imagePreview && (
          <div className="relative mb-2">
            <img
              src={imagePreview}
              alt="Selected image"
              className="max-h-80 w-full rounded-2xl border border-slate-200 object-cover"
            />
            <button
              type="button"
              aria-label="Remove image"
              onClick={() => setImage(null)}
              className="absolute right-2 top-2 rounded-full bg-black/70 px-2.5 py-1 text-sm font-bold text-white hover:bg-black/85"
            >
              ✕
            </button>
          </div>
        )}
        <div className="flex items-center gap-3 border-t border-slate-100 pt-2">
          <label
            htmlFor={imageInputId}
            title="Add image"
            className="-ml-2 cursor-pointer rounded-full p-2 text-brand-500 hover:bg-brand-50 focus-within:outline focus-within:outline-2 focus-within:outline-brand-500"
          >
            <ImageIcon />
            <span className="sr-only">Add image</span>
            <input
              id={imageInputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePickImage}
              disabled={post.isPending}
              className="sr-only"
            />
          </label>
          <span className="flex-1" />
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
