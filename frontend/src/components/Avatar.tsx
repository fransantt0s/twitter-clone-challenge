import type { UserSummary } from '../api/types'
import { avatarColor, initials } from '../lib/avatar'

const sizes = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-20 w-20 text-2xl',
}

export function Avatar({ user, size = 'md' }: { user: UserSummary; size?: keyof typeof sizes }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold text-white ${sizes[size]} ${avatarColor(user.username)}`}
    >
      {initials(user.display_name)}
    </span>
  )
}
