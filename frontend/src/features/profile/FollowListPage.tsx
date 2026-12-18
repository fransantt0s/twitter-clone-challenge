import { useInfiniteQuery } from '@tanstack/react-query'
import { NavLink, useParams } from 'react-router-dom'

import { fetchFollowers, fetchFollowing } from '../../api/users'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { Spinner } from '../../components/Spinner'
import { nextQuery } from '../../lib/pagination'
import { uniqueBy } from '../../lib/uniqueBy'
import { followListKey } from './queryKeys'
import { UserRow } from './UserRow'

export function FollowListPage({ kind }: { kind: 'followers' | 'following' }) {
  const { username = '' } = useParams()
  const fetcher = kind === 'followers' ? fetchFollowers : fetchFollowing
  const list = useInfiniteQuery({
    queryKey: followListKey(username, kind),
    queryFn: ({ pageParam }) => fetcher(username, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => nextQuery(page.next),
  })

  const tab = (to: string, label: string) => (
    <NavLink
      to={to}
      replace
      className={({ isActive }) =>
        `flex-1 py-3 text-center text-sm font-semibold hover:bg-muted ${
          isActive ? 'border-b-4 border-brand-500 text-fg' : 'text-fg-muted'
        }`
      }
    >
      {label}
    </NavLink>
  )

  const users = uniqueBy(list.data?.pages.flatMap((page) => page.results) ?? [], (u) => u.username)

  return (
    <section>
      <PageHeader title={`@${username}`} />
      <nav aria-label="Follow lists" className="flex border-b border-line">
        {tab(`/${username}/followers`, 'Followers')}
        {tab(`/${username}/following`, 'Following')}
      </nav>
      {list.isPending && <Spinner />}
      {list.isError && (
        <p className="p-6 text-center text-fg-secondary">Couldn't load this list.</p>
      )}
      {list.isSuccess && users.length === 0 && (
        <p className="px-6 py-12 text-center text-fg-secondary">
          {kind === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}
        </p>
      )}
      <ul>
        {users.map((user) => (
          <UserRow key={user.username} user={user} />
        ))}
      </ul>
      {list.hasNextPage && (
        <div className="flex justify-center p-4">
          <Button
            variant="ghost"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            Load more
          </Button>
        </div>
      )}
    </section>
  )
}
