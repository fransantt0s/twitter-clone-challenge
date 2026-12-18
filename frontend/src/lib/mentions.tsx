import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** Same rule as the backend (apps/tweets/mentions.py). */
const MENTION_PATTERN = /(?<![\w@])@([A-Za-z0-9_]{3,15})(?![A-Za-z0-9_])/g

export function linkifyMentions(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let lastIndex = 0
  for (const match of text.matchAll(MENTION_PATTERN)) {
    const start = match.index
    if (start > lastIndex) nodes.push(text.slice(lastIndex, start))
    nodes.push(
      <Link
        key={start}
        to={`/${match[1].toLowerCase()}`}
        className="text-brand-600 hover:underline"
        onClick={(event) => event.stopPropagation()}
      >
        {match[0]}
      </Link>,
    )
    lastIndex = start + match[0].length
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return nodes
}
