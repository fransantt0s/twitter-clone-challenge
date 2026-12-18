import { useQuery } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { ApiError } from '../../api/client'
import { fetchUserTweets } from '../../api/tweets'
import { fetchProfile } from '../../api/users'
import { Avatar } from '../../components/Avatar'
import { PageHeader } from '../../components/PageHeader'
import { PhotoPreview } from '../../components/PhotoPreview'
import { Spinner } from '../../components/Spinner'
import { userFeedKey } from '../tweets/feedCache'
import { TweetList } from '../tweets/TweetList'
import { useTweetFeed } from '../tweets/useTweetFeed'
import { FollowButton } from './FollowButton'
import { profileKey } from './queryKeys'

function joinedLabel(iso: string): string {
  return `Joined ${new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}`
}

export function ProfilePage() {
  const { username = '' } = useParams()
  const profile = useQuery({
    queryKey: profileKey(username),
    queryFn: () => fetchProfile(username),
  })
  const feed = useTweetFeed(userFeedKey(username), (query) => fetchUserTweets(username, query))
  const [previewOpen, setPreviewOpen] = useState(false)
  const closePreview = useCallback(() => setPreviewOpen(false), [])

  if (profile.isPending) return <Spinner label="Loading profile" />
  if (profile.isError) {
    const missing = profile.error instanceof ApiError && profile.error.status === 404
    return (
      <section>
        <PageHeader title={missing ? 'Profile' : 'Error'} />
        <div className="px-6 py-12 text-center">
          <p className="text-xl font-bold">
            {missing ? "This account doesn't exist" : "Couldn't load this profile."}
          </p>
          {missing && <p className="mt-1 text-slate-600">Try searching for another.</p>}
        </div>
      </section>
    )
  }

  const user = profile.data
  return (
    <section>
      <PageHeader title={user.display_name} subtitle={`${user.tweet_count} tweets`} />
      <div className="border-b border-slate-200 px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          {user.avatar_large_url ? (
            <button
              type="button"
              aria-label="View profile photo"
              onClick={() => setPreviewOpen(true)}
              className="rounded-full transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              <Avatar user={user} size="lg" />
            </button>
          ) : (
            <Avatar user={user} size="lg" />
          )}
          {user.is_me ? (
            <Link
              to="/settings/profile"
              className="rounded-full border border-slate-300 px-4 py-1.5 text-sm font-bold hover:bg-slate-100"
            >
              Edit profile
            </Link>
          ) : (
            <FollowButton username={user.username} isFollowing={user.is_following} />
          )}
        </div>
        <h2 className="mt-3 text-xl font-black">{user.display_name}</h2>
        <p className="text-slate-500">@{user.username}</p>
        {user.bio && <p className="mt-3 whitespace-pre-wrap">{user.bio}</p>}
        <p className="mt-3 text-sm text-slate-500">{joinedLabel(user.date_joined)}</p>
        <div className="mt-3 flex gap-5 text-sm">
          <Link to={`/${user.username}/following`} className="hover:underline">
            <strong>{user.following_count}</strong>{' '}
            <span className="text-slate-500">Following</span>
          </Link>
          <Link to={`/${user.username}/followers`} className="hover:underline">
            <strong>{user.follower_count}</strong> <span className="text-slate-500">Followers</span>
          </Link>
        </div>
      </div>
      <TweetList
        feed={feed}
        empty={<p className="px-6 py-12 text-center text-slate-600">No tweets yet.</p>}
      />
      {previewOpen && user.avatar_large_url && (
        <PhotoPreview src={user.avatar_large_url} label="Profile photo" onClose={closePreview} />
      )}
    </section>
  )
}
