import { Link } from 'react-router-dom'

import type { UserListItem } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { useAuth } from '../auth/useAuth'
import { FollowButton } from './FollowButton'

export function UserRow({ user, compact = false }: { user: UserListItem; compact?: boolean }) {
  const { user: me } = useAuth()
  const isMe = me?.username === user.username

  return (
    <li className="flex items-start gap-3 px-4 py-3 hover:bg-muted">
      <Link to={`/${user.username}`} tabIndex={-1}>
        <Avatar user={user} />
      </Link>
      <div className="min-w-0 flex-1">
        <Link to={`/${user.username}`} className="block truncate font-bold hover:underline">
          {user.display_name}
        </Link>
        <p className="truncate text-sm text-fg-muted">@{user.username}</p>
        {!compact && user.bio && <p className="mt-1 text-sm">{user.bio}</p>}
      </div>
      {!isMe && <FollowButton username={user.username} isFollowing={user.is_following} />}
    </li>
  )
}
