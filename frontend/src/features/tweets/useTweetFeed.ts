import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query'

import type { CursorPage, Tweet } from '../../api/types'
import { nextQuery } from '../../lib/pagination'

export function useTweetFeed(
  queryKey: QueryKey,
  fetchPage: (query: string | null) => Promise<CursorPage<Tweet>>,
) {
  return useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => nextQuery(lastPage.next),
  })
}
