import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { fetchNotifications, markAllRead } from '../../api/notifications'
import type { Notification, NotificationVerb } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { AtIcon, HeartIcon, UserIcon } from '../../components/icons'
import { PageHeader } from '../../components/PageHeader'
import { Spinner } from '../../components/Spinner'
import { nextQuery } from '../../lib/pagination'
import { uniqueBy } from '../../lib/uniqueBy'
import { relativeTime } from '../../lib/time'
import { unreadCountKey } from './useUnreadCount'

const copy: Record<NotificationVerb, string> = {
  follow: 'followed you',
  like: 'liked your tweet',
  mention: 'mentioned you',
}

const icons: Record<NotificationVerb, ReactNode> = {
  follow: <UserIcon className="h-6 w-6 text-brand-500" />,
  like: <HeartIcon filled className="h-6 w-6 text-rose-500" />,
  mention: <AtIcon className="h-6 w-6 text-emerald-500" />,
}

function NotificationRow({ notification }: { notification: Notification }) {
  const { actor, verb, tweet } = notification
  return (
    <li
      data-unread={!notification.read}
      className="flex gap-3 border-b border-line px-4 py-3 data-[unread=true]:bg-brand-500/10"
    >
      <span className="mt-1 shrink-0">{icons[verb]}</span>
      <div className="min-w-0 flex-1">
        <Avatar user={actor} size="sm" />
        <p className="mt-2">
          <Link to={`/${actor.username}`} className="font-bold hover:underline">
            {actor.display_name}
          </Link>{' '}
          {copy[verb]}
          <span className="text-fg-muted"> · {relativeTime(notification.created_at)}</span>
        </p>
        {tweet && <p className="mt-1 line-clamp-3 text-fg-secondary">{tweet.text}</p>}
      </div>
    </li>
  )
}

export function NotificationsPage() {
  const queryClient = useQueryClient()
  const marked = useRef(false)
  const list = useInfiniteQuery({
    queryKey: ['notifications', 'list'],
    queryFn: ({ pageParam }) => fetchNotifications(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => nextQuery(page.next),
    staleTime: 0,
  })

  // Visiting the page reads what it shows: mark everything up to the newest notification we
  // received (by time, not id; anything newer arrived after loading and stays unread), then
  // refresh the badge from the server.
  const newestShownAt = list.data?.pages[0]?.results[0]?.created_at
  useEffect(() => {
    if (newestShownAt === undefined || marked.current) return
    marked.current = true
    void markAllRead(newestShownAt).then(() =>
      queryClient.invalidateQueries({ queryKey: unreadCountKey }),
    )
  }, [newestShownAt, queryClient])

  const notifications = uniqueBy(
    list.data?.pages.flatMap((page) => page.results) ?? [],
    (n) => n.id,
  )

  return (
    <section>
      <PageHeader title="Notifications" />
      {list.isPending && <Spinner label="Loading notifications" />}
      {list.isError && (
        <p className="p-6 text-center text-fg-secondary">Couldn't load notifications.</p>
      )}
      {list.isSuccess && notifications.length === 0 && (
        <div className="px-6 py-12 text-center">
          <p className="text-xl font-bold">Nothing to see here yet</p>
          <p className="mt-1 text-fg-secondary">Follows, likes and mentions will show up here.</p>
        </div>
      )}
      <ul>
        {notifications.map((notification) => (
          <NotificationRow key={notification.id} notification={notification} />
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
