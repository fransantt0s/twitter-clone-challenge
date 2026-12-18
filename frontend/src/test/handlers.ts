import type { RequestHandler } from 'msw'

/** Default network handlers shared by every test. Feature tests add their own with server.use(). */
export const handlers: RequestHandler[] = []
