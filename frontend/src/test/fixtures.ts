import type { Me } from '../api/types'

/** In-memory backend state shared by the default MSW handlers. Reset before every test. */
export const db: { me: Me | null } = { me: null }

export const demoUser: Me = {
  username: 'demo',
  email: 'demo@flock.dev',
  display_name: 'Demo User',
  bio: 'Kicking the tyres on Flock.',
}

export function resetDb(): void {
  db.me = null
}

export function loginAs(me: Me = demoUser): Me {
  db.me = me
  return me
}
