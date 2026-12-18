import { http, HttpResponse, type RequestHandler } from 'msw'

import type { CursorPage, Tweet } from '../api/types'
import { db, demoUser, makeTweet } from './fixtures'

export const api = (path: string) => `*/api${path}`

const PAGE_SIZE = 20

/** Offset-backed fake of DRF cursor pagination (the client treats `cursor` as opaque). */
function cursorPage(items: Tweet[], request: Request, path: string): CursorPage<Tweet> {
  const offset = Number(new URL(request.url).searchParams.get('cursor') ?? 0)
  const results = items.slice(offset, offset + PAGE_SIZE)
  const nextOffset = offset + PAGE_SIZE
  return {
    results,
    previous: null,
    next: nextOffset < items.length ? `http://backend:8000/api${path}?cursor=${nextOffset}` : null,
  }
}

function findTweet(id: string | readonly string[] | undefined) {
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
    db.me = { username: body.username, email: body.email, display_name: body.display_name, bio: '' }
    return HttpResponse.json(db.me, { status: 201 })
  }),
  http.post(api('/auth/logout/'), () => {
    db.me = null
    return new HttpResponse(null, { status: 204 })
  }),

  http.get(api('/timeline/'), ({ request }) =>
    HttpResponse.json(cursorPage(db.tweets, request, '/timeline/')),
  ),
  http.get(api('/users/:username/tweets/'), ({ request, params }) => {
    const own = db.tweets.filter((t) => t.author.username === params.username)
    return HttpResponse.json(cursorPage(own, request, `/users/${params.username}/tweets/`))
  }),
  http.post(api('/tweets/'), async ({ request }) => {
    const { text } = (await request.json()) as { text: string }
    const cleaned = text.trim()
    if (!cleaned || [...cleaned].length > 280) {
      return HttpResponse.json({ text: ['Tweets can be at most 280 characters.'] }, { status: 400 })
    }
    const me = db.me ?? demoUser
    const tweet = makeTweet({
      text: cleaned,
      author: { username: me.username, display_name: me.display_name },
      is_own: true,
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
