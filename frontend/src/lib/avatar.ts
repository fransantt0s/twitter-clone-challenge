export const AVATAR_COLORS = [
  'bg-sky-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-violet-500',
  'bg-teal-500',
  'bg-orange-500',
  'bg-indigo-500',
] as const

/** Stable colour per username (simple string hash into the palette). */
export function avatarColor(username: string): string {
  let hash = 0
  for (const char of username.toLowerCase()) {
    hash = (hash * 31 + char.codePointAt(0)!) >>> 0
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

/** First letter of the first and last words, e.g. "Ana María López" -> "AL". */
export function initials(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  const first = [...words[0]][0]
  const last = words.length > 1 ? [...words[words.length - 1]][0] : ''
  return (first + last).toUpperCase()
}
