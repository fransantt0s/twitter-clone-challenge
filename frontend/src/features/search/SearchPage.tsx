import { useInfiniteQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { searchUsers } from '../../api/users'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { Spinner } from '../../components/Spinner'
import { nextQuery } from '../../lib/pagination'
import { uniqueBy } from '../../lib/uniqueBy'
import { useDebouncedValue } from '../../lib/useDebouncedValue'
import { UserRow } from '../profile/UserRow'

const SEARCH_DEBOUNCE_MS = 300

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const urlQuery = params.get('q') ?? ''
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
    if (debounced !== urlQuery.trim())
      setParams(debounced ? { q: debounced } : {}, { replace: true })
  }, [debounced, urlQuery, setParams])

  const q = urlQuery.trim()
  const results = useInfiniteQuery({
    queryKey: ['users', 'search', q.toLowerCase()],
    queryFn: ({ pageParam }) => searchUsers(q, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => nextQuery(page.next),
    enabled: q.length > 0,
  })
  const users = uniqueBy(
    results.data?.pages.flatMap((page) => page.results) ?? [],
    (u) => u.username,
  )

  return (
    <section>
      <PageHeader title="Search" />
      <div className="border-b border-line p-4">
        <input
          type="search"
          aria-label="Search users"
          placeholder="Search users"
          maxLength={50}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="w-full rounded-full bg-subtle px-4 py-2.5 outline-none focus:bg-surface focus:ring-2 focus:ring-brand-500"
        />
      </div>
      {!q && (
        <p className="px-6 py-12 text-center text-fg-secondary">
          Search people by name or @username
        </p>
      )}
      {q && results.isPending && <Spinner label="Searching" />}
      {q && results.isError && (
        <p className="p-6 text-center text-fg-secondary">Search failed. Try again.</p>
      )}
      {q && results.isSuccess && users.length === 0 && (
        <p className="px-6 py-12 text-center text-fg-secondary">No users found for “{q}”</p>
      )}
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
    </section>
  )
}
