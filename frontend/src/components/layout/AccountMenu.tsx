import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { useAuth } from '../../features/auth/useAuth'
import { useTheme } from '../../features/theme/useTheme'
import type { ThemePreference } from '../../lib/theme'
import { Avatar } from '../Avatar'

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

function ThemeSelector() {
  const { preference, setPreference } = useTheme()
  return (
    <fieldset className="px-3 py-2">
      <legend id="theme-legend" className="mb-1.5 text-xs font-semibold uppercase text-fg-muted">
        Theme
      </legend>
      <div
        role="radiogroup"
        aria-labelledby="theme-legend"
        className="flex gap-1 rounded-lg bg-subtle p-1"
      >
        {THEME_OPTIONS.map(({ value, label }) => (
          <label
            key={value}
            className={`flex-1 cursor-pointer rounded-md px-2 py-1 text-center text-xs font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-500 ${
              preference === value ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted'
            }`}
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={preference === value}
              onChange={() => setPreference(value)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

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
        className="flex items-center gap-3 rounded-full p-1 hover:bg-subtle lg:w-full lg:p-2"
      >
        <Avatar user={user} size="sm" />
        <span className="hidden min-w-0 text-left lg:block">
          <span className="block truncate text-sm font-bold">{user.display_name}</span>
          <span className="block truncate text-sm text-fg-muted">@{user.username}</span>
        </span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Account options"
          className="absolute right-0 top-12 z-30 w-56 rounded-xl bg-surface p-2 shadow-lg ring-1 ring-line sm:bottom-14 sm:left-0 sm:right-auto sm:top-auto"
        >
          <p className="truncate px-3 py-2 text-sm text-fg-muted">@{user.username}</p>
          {/* On tablet/desktop Bookmarks lives in the left nav instead. */}
          <Link
            to="/bookmarks"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm hover:bg-subtle sm:hidden"
          >
            Bookmarks
          </Link>
          <Link
            to="/settings/profile"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm hover:bg-subtle"
          >
            Edit profile
          </Link>
          <ThemeSelector />
          <button
            type="button"
            onClick={() => void logout()}
            className="block w-full rounded-lg px-3 py-2 text-left text-sm text-danger hover:bg-red-500/10"
          >
            Log out
          </button>
        </div>
      )}
    </div>
  )
}
