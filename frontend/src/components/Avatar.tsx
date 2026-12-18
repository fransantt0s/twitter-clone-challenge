import { useState } from 'react'

import type { UserSummary } from '../api/types'
import { avatarColor, initials } from '../lib/avatar'

const sizes = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-20 w-20 text-2xl',
  xl: 'h-28 w-28 text-4xl',
}

type Size = keyof typeof sizes

/** Profile photo when there is one (large rendition for big sizes), initials otherwise. */
export function Avatar({ user, size = 'md' }: { user: UserSummary; size?: Size }) {
  const src = size === 'lg' || size === 'xl' ? user.avatar_large_url : user.avatar_url
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const base = `inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full ${sizes[size]}`

  if (src && src !== failedSrc) {
    return (
      // Decorative: the display name is always rendered next to the avatar.
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className={`${base} bg-slate-200 object-cover`}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`${base} font-bold text-white ${avatarColor(user.username)}`}
    >
      {initials(user.display_name)}
    </span>
  )
}
