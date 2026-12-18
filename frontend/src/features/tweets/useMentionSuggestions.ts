import { useQuery } from '@tanstack/react-query'

import type { UserListItem } from '../../api/types'
import { searchUsers } from '../../api/users'
import { useDebouncedValue } from '../../lib/useDebouncedValue'

export const MENTION_DEBOUNCE_MS = 150
export const MAX_MENTION_SUGGESTIONS = 5

/** Up to 5 users matching the handle being typed; empty while the query is settling. */
export function useMentionSuggestions(query: string | null): UserListItem[] {
  const debounced = useDebouncedValue(query, MENTION_DEBOUNCE_MS)
  const { data } = useQuery({
    queryKey: ['users', 'mention', debounced?.toLowerCase()],
    queryFn: () => searchUsers(debounced!, null),
    enabled: Boolean(debounced),
    select: (page) => page.results.slice(0, MAX_MENTION_SUGGESTIONS),
    staleTime: 60_000,
  })
  // Never show results for an older term than the one in the textarea.
  return query && debounced === query ? (data ?? []) : []
}
