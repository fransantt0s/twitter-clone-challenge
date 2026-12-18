/** Drop repeated rows (keeps the first). Page-number lists can repeat a row when new
 *  items arrive at the top between "Load more" requests. */
export function uniqueBy<T, K>(items: T[], key: (item: T) => K): T[] {
  const seen = new Set<K>()
  return items.filter((item) => {
    const k = key(item)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}
