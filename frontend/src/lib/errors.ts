import { ApiError } from '../api/client'

/** Map an API validation error to `{field: firstMessage}` (plus `detail` for non-field errors). */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || typeof error.data !== 'object' || error.data === null) {
    return error ? { detail: 'Something went wrong. Please try again.' } : {}
  }
  if (error.status === 429) return { detail: 'Too many attempts. Please wait a minute.' }
  return Object.fromEntries(
    Object.entries(error.data as Record<string, unknown>).map(([field, value]) => [
      field,
      Array.isArray(value) ? String(value[0]) : String(value),
    ]),
  )
}
