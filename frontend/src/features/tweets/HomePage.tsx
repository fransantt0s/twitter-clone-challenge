import { Link, useSearchParams } from 'react-router-dom'

import { fetchTimeline } from '../../api/tweets'
import { PageHeader } from '../../components/PageHeader'
import { ComposeBox } from './ComposeBox'
import { homeFeedKey } from './feedCache'
import { TweetList } from './TweetList'
import { useTweetFeed } from './useTweetFeed'

export function HomePage() {
  const [params] = useSearchParams()
  const feed = useTweetFeed(homeFeedKey, fetchTimeline)

  return (
    <section>
      <PageHeader title="Home" />
      <ComposeBox autoFocus={params.get('compose') === '1'} />
      <TweetList
        feed={feed}
        empty={
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <p className="text-xl font-bold">Your timeline is empty</p>
            <p className="text-fg-secondary">Follow people to see their tweets here.</p>
            <Link to="/search" className="font-semibold text-brand-600 hover:underline">
              Find people to follow
            </Link>
          </div>
        }
      />
    </section>
  )
}
