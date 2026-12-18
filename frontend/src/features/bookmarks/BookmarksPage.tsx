import { fetchBookmarks } from '../../api/tweets'
import { PageHeader } from '../../components/PageHeader'
import { bookmarksFeedKey } from '../tweets/feedCache'
import { TweetList } from '../tweets/TweetList'
import { useTweetFeed } from '../tweets/useTweetFeed'

export function BookmarksPage() {
  const feed = useTweetFeed(bookmarksFeedKey, fetchBookmarks)

  return (
    <section>
      <PageHeader title="Bookmarks" subtitle="Only you can see what you save" />
      <TweetList
        feed={feed}
        empty={
          <div className="px-6 py-12 text-center">
            <p className="text-xl font-bold">You haven't saved any tweets yet</p>
            <p className="mt-1 text-fg-secondary">
              Tap the bookmark icon on a tweet to read it later.
            </p>
          </div>
        }
      />
    </section>
  )
}
