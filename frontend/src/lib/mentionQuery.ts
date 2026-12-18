/** An @mention being typed right before the caret. Same boundary rule as the backend
 *  parser (apps/tweets/mentions.py), so emails like a@b never trigger it. */
const IN_PROGRESS_MENTION = /(?:^|[^A-Za-z0-9_@])@([A-Za-z0-9_]{1,15})$/

export interface MentionQuery {
  /** The partial handle typed so far (without the @). */
  query: string
  /** Index of the @ in the text. */
  start: number
}

export function activeMentionQuery(text: string, caret: number): MentionQuery | null {
  const match = IN_PROGRESS_MENTION.exec(text.slice(0, caret))
  if (!match) return null
  const query = match[1]
  return { query, start: caret - query.length - 1 }
}

/** Replace `@partial` (from `start` to `caret`) with `@username ` and place the caret after it. */
export function insertMention(
  text: string,
  start: number,
  caret: number,
  username: string,
): { text: string; caret: number } {
  const mention = `@${username} `
  return { text: text.slice(0, start) + mention + text.slice(caret), caret: start + mention.length }
}
