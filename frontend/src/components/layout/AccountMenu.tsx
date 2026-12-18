import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { useAuth } from '../../features/auth/useAuth'
import { Avatar } from '../Avatar'

export function AccountMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  if (!user) return null

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-3 rounded-full p-1 hover:bg-slate-100 lg:w-full lg:p-2"
      >
        <Avatar user={user} size="sm" />
        <span className="hidden min-w-0 text-left lg:block">
          <span className="block truncate text-sm font-bold">{user.display_name}</span>
          <span className="block truncate text-sm text-slate-500">@{user.username}</span>
        </span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Account options"
          className="absolute right-0 top-12 z-30 w-56 rounded-xl bg-white p-2 shadow-lg ring-1 ring-slate-200 sm:bottom-14 sm:left-0 sm:right-auto sm:top-auto"
        >
          <p className="truncate px-3 py-2 text-sm text-slate-500">@{user.username}</p>
          {/* On tablet/desktop Bookmarks lives in the left nav instead. */}
          <Link
            to="/bookmarks"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm hover:bg-slate-100 sm:hidden"
          >
            Bookmarks
          </Link>
          <Link
            to="/settings/profile"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm hover:bg-slate-100"
          >
            Edit profile
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
          >
            Log out
          </button>
        </div>
      )}
    </div>
  )
}
