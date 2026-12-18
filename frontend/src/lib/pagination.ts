/**
 * DRF returns absolute `next` URLs built from the request host, which may be the
 * backend's internal name behind the dev proxy. We only keep the query string.
 */
export function nextQuery(url: string | null): string | null {
  if (!url) return null
  return new URL(url).search || null
}
