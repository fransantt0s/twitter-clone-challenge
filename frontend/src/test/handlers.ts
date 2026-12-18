import { http, HttpResponse, type RequestHandler } from 'msw'

import { db, demoUser } from './fixtures'

export const api = (path: string) => `*/api${path}`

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
]
