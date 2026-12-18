import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** Same rule as the backend (apps/tweets/mentions.py). */
const MENTION_PATTERN = /(?<![A-Za-z0-9_@])@([A-Za-z0-9_]{3,15})(?![A-Za-z0-9_])/g

export interface TextSegment {
  text: string
  mention: boolean
}

/** Split text into plain and @mention segments. Single source of truth for both the
 *  posted-tweet links and the composer's live highlighting. */
export function splitMentions(text: string): TextSegment[] {
  const segments: TextSegment[] = []
  let lastIndex = 0
  for (const match of text.matchAll(MENTION_PATTERN)) {
    if (match.index > lastIndex)
      segments.push({ text: text.slice(lastIndex, match.index), mention: false })
    segments.push({ text: match[0], mention: true })
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < text.length) segments.push({ text: text.slice(lastIndex), mention: false })
  return segments
}

export function linkifyMentions(text: string): ReactNode[] {
  return splitMentions(text).map((segment, index) =>
    segment.mention ? (
      <Link
        key={index}
        to={`/${segment.text.slice(1).toLowerCase()}`}
        className="text-brand-600 hover:underline"
        onClick={(event) => event.stopPropagation()}
      >
        {segment.text}
      </Link>
    ) : (
      segment.text
    ),
  )
}
