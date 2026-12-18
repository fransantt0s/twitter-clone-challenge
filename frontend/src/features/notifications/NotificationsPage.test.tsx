import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { addNotification, db, loginAs, noPhoto } from '../../test/fixtures'
import { api } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const juan = { ...noPhoto, username: 'juan', display_name: 'Juan Pérez' }

async function openNotifications() {
  loginAs()
  const utils = renderApp('/notifications')
  const main = within(await screen.findByRole('main'))
  return { ...utils, main }
}

describe('NotificationsPage', () => {
  it('renders follow, like and mention notifications with correct copy', async () => {
    addNotification({ verb: 'follow' })
    addNotification({ verb: 'like', actor: juan, tweet: { id: 7, text: 'my liked tweet' } })
    addNotification({ verb: 'mention', tweet: { id: 8, text: 'hey @demo look' } })
    const { main } = await openNotifications()

    const items = await main.findAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent('Ana Torres mentioned you')
    expect(items[0]).toHaveTextContent('hey @demo look')
    expect(items[1]).toHaveTextContent('Juan Pérez liked your tweet')
    expect(items[1]).toHaveTextContent('my liked tweet')
    expect(items[2]).toHaveTextContent('Ana Torres followed you')
    expect(within(items[2]).getByRole('link', { name: 'Ana Torres' })).toHaveAttribute(
      'href',
      '/ana',
    )
  })

  it('highlights unread notifications', async () => {
    addNotification({ verb: 'follow', read: true })
    addNotification({ verb: 'follow', actor: juan })
    const { main } = await openNotifications()

    const [unread, read] = await main.findAllByRole('listitem')
    expect(unread).toHaveAttribute('data-unread', 'true')
    expect(read).toHaveAttribute('data-unread', 'false')
  })

  it('marks all as read on visit and clears the badge', async () => {
    addNotification()
    addNotification({ actor: juan })
    loginAs()
    const { user } = renderApp('/')
    const nav = within(await screen.findByRole('navigation', { name: 'Primary' }))

    await user.click(await nav.findByRole('link', { name: 'Notifications (2 unread)' }))

    expect(await nav.findByRole('link', { name: 'Notifications' })).toBeInTheDocument()
    expect(db.notifications.every((n) => n.read)).toBe(true)
  })

  it('only marks what was shown: a notification arriving meanwhile stays unread', async () => {
    addNotification()
    let sentUpTo: number | undefined
    server.use(
      http.post(api('/notifications/mark-read/'), async ({ request }) => {
        sentUpTo = ((await request.json()) as { up_to_id: number }).up_to_id
        addNotification({ actor: juan }) // arrives between list load and mark-read
        db.notifications = db.notifications.map((n) =>
          n.id <= sentUpTo! ? { ...n, read: true } : n,
        )
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await openNotifications()
    const nav = within(screen.getByRole('navigation', { name: 'Primary' }))

    expect(await nav.findByRole('link', { name: 'Notifications (1 unread)' })).toBeInTheDocument()
    expect(sentUpTo).toBe(db.notifications[1].id)
  })

  it('shows empty state', async () => {
    const { main } = await openNotifications()

    expect(await main.findByText('Nothing to see here yet')).toBeInTheDocument()
  })
})
