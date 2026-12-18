const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Twitter-style compact timestamp: now, 5m, 3h, 2d, Dec 3, Jun 1, 2025. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000)
  if (seconds < MINUTE) return 'now'
  if (seconds < HOUR) return `${Math.floor(seconds / MINUTE)}m`
  if (seconds < DAY) return `${Math.floor(seconds / HOUR)}h`
  if (seconds < 7 * DAY) return `${Math.floor(seconds / DAY)}d`
  const sameYear = date.getUTCFullYear() === now.getUTCFullYear()
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
    timeZone: 'UTC',
  })
}
