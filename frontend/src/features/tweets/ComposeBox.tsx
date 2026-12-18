import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react'

import { createTweet } from '../../api/tweets'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { ImageIcon } from '../../components/icons'
import { fieldErrors } from '../../lib/errors'
import { activeMentionQuery, insertMention } from '../../lib/mentionQuery'
import { splitMentions } from '../../lib/mentions'
import { TWEET_MAX_LENGTH, tweetLength } from '../../lib/tweetLength'
import { useAuth } from '../auth/useAuth'
import { homeFeedKey, prependToFeed, userFeedKey } from './feedCache'
import { useMentionSuggestions } from './useMentionSuggestions'

/** Keeps a trailing newline from collapsing in the highlight backdrop. */
const ZERO_WIDTH_SPACE = String.fromCharCode(0x200b)

export function ComposeBox({ autoFocus = false }: { autoFocus?: boolean }) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const textareaId = useId()
  const imageInputId = useId()
  const [text, setText] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)

  // @mention autocomplete (spec 14): caret tracking + an ARIA combobox listbox.
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const highlightRef = useRef<HTMLDivElement>(null)
  const listboxId = useId()
  const [caret, setCaret] = useState(0)
  const [pendingCaret, setPendingCaret] = useState<number | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [dismissedAt, setDismissedAt] = useState<number | null>(null)
  const mention = activeMentionQuery(text, caret)
  const suggestions = useMentionSuggestions(mention?.query ?? null)
  const suggestionsOpen =
    mention !== null && suggestions.length > 0 && dismissedAt !== mention.start
  const activeOption = suggestionsOpen ? Math.min(activeIndex, suggestions.length - 1) : -1

  useEffect(() => setActiveIndex(0), [mention?.query])

  // After inserting a mention, put the caret right after it (once React rendered the text).
  useLayoutEffect(() => {
    if (pendingCaret === null || !textareaRef.current) return
    textareaRef.current.focus()
    textareaRef.current.setSelectionRange(pendingCaret, pendingCaret)
    setPendingCaret(null)
  }, [pendingCaret])

  function pickMention(username: string) {
    if (!mention) return
    const next = insertMention(text, mention.start, caret, username)
    setText(next.text)
    setCaret(next.caret)
    setPendingCaret(next.caret)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!suggestionsOpen || !mention) return
    const count = suggestions.length
    if (event.key === 'ArrowDown') setActiveIndex((activeOption + 1) % count)
    else if (event.key === 'ArrowUp') setActiveIndex((activeOption - 1 + count) % count)
    else if (event.key === 'Enter' || event.key === 'Tab')
      pickMention(suggestions[activeOption].username)
    else if (event.key === 'Escape') setDismissedAt(mention.start)
    else return
    event.preventDefault() // keep Enter from adding a newline and Tab from leaving the field
  }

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
    <form onSubmit={handleSubmit} className="flex gap-3 border-b border-line px-4 py-3">
      <Avatar user={user} />
      <div className="min-w-0 flex-1">
        <label htmlFor={textareaId} className="sr-only">
          What's happening?
        </label>
        <div className="relative">
          {/* Live @mention highlight: same text, same box, painted behind a transparent
              textarea (a textarea can't colour part of its text). Decorative only. */}
          <div
            ref={highlightRef}
            data-testid="composer-highlight"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words py-2 text-lg"
          >
            {splitMentions(text).map((segment, index) =>
              segment.mention ? (
                <span key={index} data-mention className="text-brand-500">
                  {segment.text}
                </span>
              ) : (
                <span key={index}>{segment.text}</span>
              ),
            )}
            {/* A trailing newline collapses in layout; pad it so line counts match. */}
            {text.endsWith('\n') && ZERO_WIDTH_SPACE}
          </div>
          <textarea
            id={textareaId}
            ref={textareaRef}
            // Focus during mount (not in an effect), so it can't race with what renders next.
            autoFocus={autoFocus}
            rows={2}
            placeholder="What's happening?"
            value={text}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={suggestionsOpen}
            aria-controls={listboxId}
            aria-activedescendant={
              activeOption >= 0 ? `${listboxId}-option-${activeOption}` : undefined
            }
            onChange={(event) => {
              setText(event.target.value)
              setCaret(event.target.selectionStart)
            }}
            onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
            onKeyDown={handleKeyDown}
            onScroll={(event) => {
              if (highlightRef.current)
                highlightRef.current.scrollTop = event.currentTarget.scrollTop
            }}
            className="relative w-full resize-none border-0 bg-transparent py-2 text-lg text-transparent caret-fg outline-none placeholder:text-fg-muted selection:bg-brand-500/25"
          />
          {suggestionsOpen && (
            <ul
              id={listboxId}
              role="listbox"
              aria-label="Suggested users"
              className="absolute left-0 right-0 top-full z-20 overflow-hidden rounded-xl bg-surface shadow-lg ring-1 ring-line"
            >
              {suggestions.map((suggestion, index) => (
                <li
                  key={suggestion.username}
                  id={`${listboxId}-option-${index}`}
                  role="option"
                  aria-selected={index === activeOption}
                  // mousedown would blur the textarea before the click lands.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pickMention(suggestion.username)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${
                    index === activeOption ? 'bg-subtle' : ''
                  }`}
                >
                  <Avatar user={suggestion} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">
                      {suggestion.display_name}
                    </span>
                    <span className="block truncate text-sm text-fg-muted">
                      @{suggestion.username}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {error && (
          <p role="alert" className="mb-2 text-sm text-danger">
            {error}
          </p>
        )}
        {imagePreview && (
          <div className="relative mb-2">
            <img
              src={imagePreview}
              alt="Selected image"
              className="max-h-80 w-full rounded-2xl border border-line object-cover"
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
        <div className="flex items-center gap-3 border-t border-line pt-2">
          <label
            htmlFor={imageInputId}
            title="Add image"
            className="-ml-2 cursor-pointer rounded-full p-2 text-brand-500 hover:bg-brand-500/10 focus-within:outline focus-within:outline-2 focus-within:outline-brand-500"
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
            className={`text-sm tabular-nums ${remaining < 0 ? 'font-bold text-danger' : remaining <= 20 ? 'text-amber-600' : 'text-fg-muted'}`}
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
