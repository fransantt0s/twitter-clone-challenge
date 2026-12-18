import { http, HttpResponse, type RequestHandler } from 'msw'

import type { CursorPage, Page } from '../api/types'
import {
  db,
  demoUser,
  noPhoto,
  samplePhoto,
  sampleTweetImage,
  follow,
  isFollowing,
  makeTweet,
  toListItem,
  toProfile,
  type UserRecord,
} from './fixtures'

export const api = (path: string) => `*/api${path}`

const PAGE_SIZE = 20

/** Offset-backed fake of DRF cursor pagination (the client treats `cursor` as opaque). */
function cursorPage<T>(items: T[], request: Request, path: string): CursorPage<T> {
  const offset = Number(new URL(request.url).searchParams.get('cursor') ?? 0)
  const results = items.slice(offset, offset + PAGE_SIZE)
  const nextOffset = offset + PAGE_SIZE
  return {
    results,
    previous: null,
    next: nextOffset < items.length ? `http://backend:8000/api${path}?cursor=${nextOffset}` : null,
  }
}

/** Fake of DRF page-number pagination. */
function numberPage<T>(items: T[], request: Request, path: string): Page<T> {
  const url = new URL(request.url)
  const page = Number(url.searchParams.get('page') ?? 1)
  const results = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  url.searchParams.set('page', String(page + 1))
  return {
    count: items.length,
    results,
    previous: null,
    next: page * PAGE_SIZE < items.length ? `http://backend:8000/api${path}${url.search}` : null,
  }
}

const findUser = (username: unknown): UserRecord | undefined =>
  db.users.find((u) => u.username.toLowerCase() === String(username).toLowerCase())

const notFound = () => HttpResponse.json({ detail: 'Not found.' }, { status: 404 })

function findTweet(id: string | number | readonly string[] | undefined) {
  return db.tweets.find((tweet) => tweet.id === Number(id))
}

/** Default network handlers shared by every test. Feature tests add their own with server.use(). */
export const handlers: RequestHandler[] = [
  http.get(api('/auth/csrf/'), () => new HttpResponse(null, { status: 204 })),
  http.get(api('/auth/me/'), () =>
    db.me ? HttpResponse.json(db.me) : HttpResponse.json({ detail: 'no session' }, { status: 401 }),
  ),
  http.post(api('/auth/login/'), async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string }
    if (body.email.toLowerCase() === demoUser.email && body.password === 'password123') {
      db.me = demoUser
      return HttpResponse.json(demoUser)
    }
    return HttpResponse.json({ detail: 'Invalid email or password.' }, { status: 400 })
  }),
  http.post(api('/auth/register/'), async ({ request }) => {
    const body = (await request.json()) as Record<string, string>
    if (body.username === 'taken') {
      return HttpResponse.json({ username: ['This username is already taken.'] }, { status: 400 })
    }
    db.me = {
      ...noPhoto,
      username: body.username,
      email: body.email,
      display_name: body.display_name,
      bio: '',
    }
    return HttpResponse.json(db.me, { status: 201 })
  }),
  http.post(api('/auth/logout/'), () => {
    db.me = null
    return new HttpResponse(null, { status: 204 })
  }),

  http.patch(api('/auth/me/'), async ({ request }) => {
    const patch = (await request.json()) as { display_name?: string; bio?: string }
    if (patch.bio !== undefined && patch.bio.length > 160) {
      return HttpResponse.json(
        { bio: ['Ensure this field has no more than 160 characters.'] },
        { status: 400 },
      )
    }
    db.me = { ...db.me!, ...patch }
    const record = findUser(db.me.username)
    if (record) Object.assign(record, patch)
    return HttpResponse.json(db.me)
  }),

  http.get(api('/users/'), ({ request }) => {
    const q = (new URL(request.url).searchParams.get('q') ?? '').trim().toLowerCase()
    if (!q) return HttpResponse.json({ q: ['This field may not be blank.'] }, { status: 400 })
    const me = db.me?.username ?? ''
    const matches = db.users.filter(
      (u) =>
        u.username !== me &&
        (u.username.toLowerCase().includes(q) || u.display_name.toLowerCase().includes(q)),
    )
    return HttpResponse.json(numberPage(matches.map(toListItem), request, '/users/'))
  }),
  http.put(api('/auth/me/avatar/'), async ({ request }) => {
    const file = (await request.formData()).get('avatar')
    if (!(file instanceof File) || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
      return HttpResponse.json(
        { avatar: ['Upload a valid JPEG, PNG or WebP image.'] },
        { status: 400 },
      )
    }
    db.me = { ...db.me!, ...samplePhoto }
    Object.assign(findUser(db.me.username) ?? {}, samplePhoto)
    return HttpResponse.json(db.me)
  }),
  http.delete(api('/auth/me/avatar/'), () => {
    db.me = { ...db.me!, ...noPhoto }
    Object.assign(findUser(db.me.username) ?? {}, noPhoto)
    return HttpResponse.json(db.me)
  }),

  http.get(api('/users/suggestions/'), () => {
    const me = db.me?.username ?? ''
    const candidates = db.users.filter((u) => u.username !== me && !isFollowing(me, u.username))
    return HttpResponse.json(candidates.slice(0, 5).map(toListItem))
  }),
  http.get(api('/users/:username/'), ({ params }) => {
    const user = findUser(params.username)
    return user ? HttpResponse.json(toProfile(user)) : notFound()
  }),
  http.post(api('/users/:username/follow/'), ({ params }) => {
    const user = findUser(params.username)
    if (!user) return notFound()
    follow(db.me!.username, user.username)
    return HttpResponse.json({ is_following: true, follower_count: toProfile(user).follower_count })
  }),
  http.delete(api('/users/:username/follow/'), ({ params }) => {
    const user = findUser(params.username)
    if (!user) return notFound()
    db.follows = db.follows.filter(
      (f) => !(f.follower === db.me!.username && f.following === user.username),
    )
    return HttpResponse.json({
      is_following: false,
      follower_count: toProfile(user).follower_count,
    })
  }),
  http.get(api('/users/:username/followers/'), ({ params, request }) => {
    const user = findUser(params.username)
    if (!user) return notFound()
    const rows = db.follows
      .filter((f) => f.following === user.username)
      .map((f) => findUser(f.follower)!)
    return HttpResponse.json(
      numberPage(rows.map(toListItem), request, `/users/${user.username}/followers/`),
    )
  }),
  http.get(api('/users/:username/following/'), ({ params, request }) => {
    const user = findUser(params.username)
    if (!user) return notFound()
    const rows = db.follows
      .filter((f) => f.follower === user.username)
      .map((f) => findUser(f.following)!)
    return HttpResponse.json(
      numberPage(rows.map(toListItem), request, `/users/${user.username}/following/`),
    )
  }),

  http.get(api('/notifications/'), ({ request }) => {
    // Like the real API: newest first by created_at (ids needn't follow time).
    const sorted = [...db.notifications].sort(
      (a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id,
    )
    return HttpResponse.json(cursorPage(sorted, request, '/notifications/'))
  }),
  http.get(api('/notifications/unread-count/'), () =>
    HttpResponse.json({ count: db.notifications.filter((n) => !n.read).length }),
  ),
  http.post(api('/notifications/mark-read/'), async ({ request }) => {
    const body = ((await request.json().catch(() => ({}))) ?? {}) as { up_to?: string }
    const isSeen = (createdAt: string) => !body.up_to || createdAt <= body.up_to
    db.notifications = db.notifications.map((n) =>
      isSeen(n.created_at) ? { ...n, read: true } : n,
    )
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(api('/tweets/:id/bookmark/'), ({ params }) => {
    if (db.failBookmarks) return HttpResponse.json({ detail: 'boom' }, { status: 500 })
    const id = Number(params.id)
    if (!db.bookmarks.includes(id)) db.bookmarks.unshift(id)
    Object.assign(findTweet(params.id)!, { bookmarked_by_me: true })
    return HttpResponse.json({ bookmarked_by_me: true })
  }),
  http.delete(api('/tweets/:id/bookmark/'), ({ params }) => {
    if (db.failBookmarks) return HttpResponse.json({ detail: 'boom' }, { status: 500 })
    db.bookmarks = db.bookmarks.filter((id) => id !== Number(params.id))
    Object.assign(findTweet(params.id)!, { bookmarked_by_me: false })
    return HttpResponse.json({ bookmarked_by_me: false })
  }),
  http.get(api('/bookmarks/'), ({ request }) => {
    const saved = db.bookmarks.map((id) => ({ ...findTweet(id)!, bookmarked_by_me: true }))
    return HttpResponse.json(cursorPage(saved, request, '/bookmarks/'))
  }),

  http.get(api('/tweets/search/'), ({ request }) => {
    const q = (new URL(request.url).searchParams.get('q') ?? '').trim().toLowerCase()
    if (!q) return HttpResponse.json({ q: ['This field may not be blank.'] }, { status: 400 })
    // Whole-word match, like PostgreSQL full-text search with the 'simple' config.
    const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? []
    const terms = words(q)
    const matches = db.tweets.filter((t) => terms.every((term) => words(t.text).includes(term)))
    return HttpResponse.json(cursorPage(matches, request, '/tweets/search/'))
  }),

  http.get(api('/timeline/'), ({ request }) =>
    HttpResponse.json(cursorPage(db.tweets, request, '/timeline/')),
  ),
  http.get(api('/users/:username/tweets/'), ({ request, params }) => {
    const own = db.tweets.filter((t) => t.author.username === params.username)
    return HttpResponse.json(cursorPage(own, request, `/users/${params.username}/tweets/`))
  }),
  http.post(api('/tweets/'), async ({ request }) => {
    let text = ''
    let image: File | null = null
    if (request.headers.get('Content-Type')?.startsWith('multipart/form-data')) {
      const form = await request.formData()
      text = String(form.get('text') ?? '')
      image = form.get('image') as File | null
      if (image && !/^image\/(jpeg|png|webp)$/.test(image.type)) {
        return HttpResponse.json(
          { image: ['Upload a valid JPEG, PNG or WebP image.'] },
          { status: 400 },
        )
      }
    } else {
      text = ((await request.json()) as { text: string }).text
    }
    const cleaned = text.trim()
    if (!cleaned && !image) {
      return HttpResponse.json({ text: ['Add some text or an image.'] }, { status: 400 })
    }
    if ([...cleaned].length > 280) {
      return HttpResponse.json({ text: ['Tweets can be at most 280 characters.'] }, { status: 400 })
    }
    const me = db.me ?? demoUser
    const tweet = makeTweet({
      text: cleaned,
      author: {
        username: me.username,
        display_name: me.display_name,
        avatar_url: me.avatar_url,
        avatar_large_url: me.avatar_large_url,
      },
      is_own: true,
      image: image ? sampleTweetImage : null,
    })
    db.tweets.unshift(tweet)
    return HttpResponse.json(tweet, { status: 201 })
  }),
  http.delete(api('/tweets/:id/'), ({ params }) => {
    db.tweets = db.tweets.filter((tweet) => tweet.id !== Number(params.id))
    return new HttpResponse(null, { status: 204 })
  }),
  http.post(api('/tweets/:id/like/'), ({ params }) => {
    if (db.failLikes) return HttpResponse.json({ detail: 'boom' }, { status: 500 })
    const tweet = findTweet(params.id)!
    if (!tweet.liked_by_me)
      Object.assign(tweet, { liked_by_me: true, like_count: tweet.like_count + 1 })
    return HttpResponse.json({ like_count: tweet.like_count, liked_by_me: true })
  }),
  http.delete(api('/tweets/:id/like/'), ({ params }) => {
    if (db.failLikes) return HttpResponse.json({ detail: 'boom' }, { status: 500 })
    const tweet = findTweet(params.id)!
    if (tweet.liked_by_me)
      Object.assign(tweet, { liked_by_me: false, like_count: tweet.like_count - 1 })
    return HttpResponse.json({ like_count: tweet.like_count, liked_by_me: false })
  }),
]
