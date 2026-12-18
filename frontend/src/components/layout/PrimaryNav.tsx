import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

import { BellIcon, BookmarkIcon, HomeIcon, SearchIcon, UserIcon } from '../icons'

interface PrimaryNavProps {
  username: string
  unreadCount: number
}

function badgeText(count: number): string {
  return count > 9 ? '9+' : String(count)
}

function NavItem({
  to,
  label,
  icon,
  end,
  badge,
  className = '',
}: {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
  badge?: number
  className?: string
}) {
  const accessibleName = badge ? `${label} (${badge} unread)` : label
  return (
    <NavLink
      to={to}
      end={end}
      aria-label={accessibleName}
      className={({ isActive }) =>
        `relative flex flex-1 items-center justify-center gap-4 rounded-full p-3 transition-colors hover:bg-slate-100 sm:flex-none lg:justify-start lg:px-4 ${
          isActive ? 'font-bold text-slate-900' : 'text-slate-600'
        } ${className}`
      }
    >
      <span className="relative">
        {icon}
        {badge ? (
          <span className="absolute -right-2 -top-1.5 min-w-[1.1rem] rounded-full bg-brand-500 px-1 text-center text-[0.65rem] font-bold leading-[1.1rem] text-white">
            {badgeText(badge)}
          </span>
        ) : null}
      </span>
      <span className="hidden text-lg lg:inline">{label}</span>
    </NavLink>
  )
}

/**
 * A single nav element: a fixed bottom tab bar on phones, a left rail from `sm`,
 * and a labelled sidebar from `lg`. Layout changes are pure CSS.
 */
export function PrimaryNav({ username, unreadCount }: PrimaryNavProps) {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white/95 backdrop-blur sm:sticky sm:top-0 sm:h-screen sm:flex-col sm:gap-1 sm:border-t-0 sm:bg-transparent sm:backdrop-blur-none sm:px-2 sm:pt-16"
    >
      <NavItem to="/" end label="Home" icon={<HomeIcon />} />
      <NavItem to="/search" label="Search" icon={<SearchIcon />} />
      <NavItem to="/notifications" label="Notifications" icon={<BellIcon />} badge={unreadCount} />
      {/* Phones reach Bookmarks from the account menu, keeping the tab bar at 4 icons. */}
      <NavItem
        to="/bookmarks"
        label="Bookmarks"
        icon={<BookmarkIcon className="h-6 w-6" />}
        className="hidden sm:flex"
      />
      <NavItem to={`/${username}`} label="Profile" icon={<UserIcon />} end />
    </nav>
  )
}
