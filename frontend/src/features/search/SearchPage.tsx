import { useInfiniteQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { searchTweets } from '../../api/tweets'
import { searchUsers } from '../../api/users'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { Spinner } from '../../components/Spinner'
import { nextQuery } from '../../lib/pagination'
import { uniqueBy } from '../../lib/uniqueBy'
import { useDebouncedValue } from '../../lib/useDebouncedValue'
import { UserRow } from '../profile/UserRow'
import { TweetList } from '../tweets/TweetList'
import { useTweetFeed } from '../tweets/useTweetFeed'

const SEARCH_DEBOUNCE_MS = 300

type SearchTab = 'people' | 'tweets'
const TABS: { id: SearchTab; label: string }[] = [
  { id: 'people', label: 'People' },
  { id: 'tweets', label: 'Tweets' },
]

const Message = ({ children }: { children: React.ReactNode }) => (
  <p className="px-6 py-12 text-center text-fg-secondary">{children}</p>
)

function PeopleResults({ q }: { q: string }) {
  const results = useInfiniteQuery({
    queryKey: ['users', 'search', q.toLowerCase()],
    queryFn: ({ pageParam }) => searchUsers(q, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => nextQuery(page.next),
  })
  const users = uniqueBy(
    results.data?.pages.flatMap((page) => page.results) ?? [],
    (u) => u.username,
  )

  if (results.isPending) return <Spinner label="Searching" />
  if (results.isError) return <Message>Search failed. Try again.</Message>
  if (users.length === 0) return <Message>No users found for “{q}”</Message>
  return (
    <>
      <ul>
        {users.map((user) => (
          <UserRow key={user.username} user={user} />
        ))}
      </ul>
      {results.hasNextPage && (
        <div className="flex justify-center p-4">
          <Button
            variant="ghost"
            disabled={results.isFetchingNextPage}
            onClick={() => void results.fetchNextPage()}
          >
            Load more
          </Button>
        </div>
      )}
    </>
  )
}

function TweetResults({ q }: { q: string }) {
  // Under the 'feed' prefix, so likes/bookmarks/deletes made here update every feed.
  const feed = useTweetFeed(['feed', 'search', q.toLowerCase()], (cursor) =>
    searchTweets(q, cursor),
  )
  return <TweetList feed={feed} empty={<Message>No tweets found for “{q}”</Message>} />
}

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const urlQuery = params.get('q') ?? ''
  const tab: SearchTab = params.get('tab') === 'tweets' ? 'tweets' : 'people'
  const [input, setInput] = useState(urlQuery)
  const debounced = useDebouncedValue(input.trim(), SEARCH_DEBOUNCE_MS)
  const debouncedRef = useRef(debounced)
  debouncedRef.current = debounced

  // Sync the input when the URL changes from elsewhere (sidebar box, Back button), but not
  // when the change is our own debounced write, or we'd clobber keystrokes typed meanwhile.
  useEffect(() => {
    if (urlQuery.trim() !== debouncedRef.current) setInput(urlQuery)
  }, [urlQuery])

  useEffect(() => {
    if (debounced === urlQuery.trim()) return
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (debounced) next.set('q', debounced)
        else next.delete('q')
        return next
      },
      { replace: true },
    )
  }, [debounced, urlQuery, setParams])

  function selectTab(next: SearchTab) {
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        if (next === 'people') updated.delete('tab')
        else updated.set('tab', next)
        return updated
      },
      { replace: true },
    )
  }

  const q = urlQuery.trim()

  return (
    <section>
      <PageHeader title="Search" />
      <div className="border-b border-line px-4 pt-4">
        <input
          type="search"
          aria-label="Search"
          placeholder={tab === 'tweets' ? 'Search tweets' : 'Search people'}
          maxLength={50}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="w-full rounded-full bg-subtle px-4 py-2.5 outline-none focus:bg-surface focus:ring-2 focus:ring-brand-500"
        />
        <div role="tablist" aria-label="Search results" className="mt-2 flex">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => selectTab(id)}
              className={`flex-1 py-3 text-sm font-semibold hover:bg-muted ${
                tab === id ? 'border-b-4 border-brand-500 text-fg' : 'text-fg-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" aria-label={tab === 'tweets' ? 'Tweets' : 'People'}>
        {!q && (
          <Message>
            {tab === 'tweets'
              ? 'Search tweets by their words'
              : 'Search people by name or @username'}
          </Message>
        )}
        {q && tab === 'people' && <PeopleResults q={q} />}
        {q && tab === 'tweets' && <TweetResults q={q} />}
      </div>
    </section>
  )
}
