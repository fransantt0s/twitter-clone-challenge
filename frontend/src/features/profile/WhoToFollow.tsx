import { useQuery } from '@tanstack/react-query'

import { fetchSuggestions } from '../../api/users'
import { suggestionsKey } from './queryKeys'
import { UserRow } from './UserRow'

export function WhoToFollow() {
  const { data } = useQuery({ queryKey: suggestionsKey, queryFn: fetchSuggestions })
  if (!data || data.length === 0) return null

  return (
    <section
      aria-label="Who to follow"
      role="complementary"
      className="rounded-2xl bg-slate-50 py-3"
    >
      <h2 className="px-4 pb-2 text-xl font-bold">Who to follow</h2>
      <ul>
        {data.map((user) => (
          <UserRow key={user.username} user={user} compact />
        ))}
      </ul>
    </section>
  )
}
