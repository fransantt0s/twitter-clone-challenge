import { Link, Outlet } from 'react-router-dom'

import { useAuth } from '../../features/auth/useAuth'
import { useUnreadCount } from '../../features/notifications/useUnreadCount'
import { WhoToFollow } from '../../features/profile/WhoToFollow'
import { FeatherIcon } from '../icons'
import { AccountMenu } from './AccountMenu'
import { PrimaryNav } from './PrimaryNav'
import { RightSidebar } from './RightSidebar'

export function AppLayout() {
  const { user } = useAuth()
  const unreadCount = useUnreadCount(Boolean(user))
  if (!user) return null

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl">
      {/* Left column from sm: brand + nav rail. On phones the nav inside is a fixed bottom bar. */}
      <div className="sm:relative sm:w-20 sm:shrink-0 lg:w-64">
        <Link
          to="/"
          className="absolute left-0 right-0 top-3 z-30 hidden px-5 text-2xl font-black text-brand-500 sm:block lg:px-6"
        >
          <span className="lg:hidden" aria-hidden="true">
            F
          </span>
          <span className="hidden lg:inline">Flock</span>
          <span className="sr-only">Flock home</span>
        </Link>
        <PrimaryNav username={user.username} unreadCount={unreadCount} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col border-slate-200 sm:max-w-[600px] sm:border-x">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur sm:hidden">
          <Link to="/" className="text-xl font-black text-brand-500">
            Flock
          </Link>
        </header>
        <main className="flex-1 pb-20 sm:pb-0">
          <Outlet />
        </main>
      </div>

      <RightSidebar>
        <WhoToFollow />
      </RightSidebar>

      {/* One account menu, positioned by breakpoint: mobile top-right, rail bottom from sm. */}
      <div className="fixed right-3 top-1.5 z-30 sm:bottom-4 sm:left-[max(0.75rem,calc((100vw-72rem)/2+0.75rem))] sm:right-auto sm:top-auto lg:w-56">
        <AccountMenu />
      </div>

      {/* Mobile compose shortcut */}
      <Link
        to="/?compose=1"
        aria-label="Compose tweet"
        className="fixed bottom-20 right-4 z-20 rounded-full bg-brand-500 p-4 text-white shadow-lg hover:bg-brand-600 sm:hidden"
      >
        <FeatherIcon />
      </Link>
    </div>
  )
}
