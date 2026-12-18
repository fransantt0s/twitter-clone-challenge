import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { followUser, unfollowUser } from '../../api/users'
import { FEED_KEY } from '../tweets/feedCache'

interface FollowButtonProps {
  username: string
  isFollowing: boolean
}

/** Optimistic follow toggle. Refreshes everything that depends on the follow graph. */
export function FollowButton({ username, isFollowing }: FollowButtonProps) {
  const queryClient = useQueryClient()
  const [following, setFollowing] = useState(isFollowing)

  useEffect(() => setFollowing(isFollowing), [isFollowing])

  const toggle = useMutation({
    mutationFn: (follow: boolean) => (follow ? followUser(username) : unfollowUser(username)),
    onMutate: (follow) => setFollowing(follow),
    onError: (_error, follow) => setFollowing(!follow),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['profile'] }),
        // Not the suggestions: a just-followed user should stay visible as "Following".
        queryClient.invalidateQueries({ queryKey: ['users', 'follow-list'] }),
        queryClient.invalidateQueries({ queryKey: FEED_KEY }),
      ]),
  })

  return (
    <button
      type="button"
      aria-pressed={following}
      disabled={toggle.isPending}
      onClick={() => toggle.mutate(!following)}
      className={`group shrink-0 rounded-full px-4 py-1.5 text-sm font-bold transition-colors disabled:opacity-60 ${
        following
          ? 'border border-slate-300 bg-white text-slate-900 hover:border-red-300 hover:bg-red-50 hover:text-red-600'
          : 'bg-slate-900 text-white hover:bg-slate-700'
      }`}
    >
      {following ? 'Following' : 'Follow'}
    </button>
  )
}
