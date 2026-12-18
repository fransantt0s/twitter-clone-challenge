import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

export function RightSidebar({ children }: { children?: ReactNode }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const q = query.trim()
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`)
  }

  return (
    <aside className="sticky top-0 hidden h-screen w-80 shrink-0 flex-col gap-4 px-6 py-3 lg:flex">
      <form role="search" onSubmit={handleSubmit}>
        <input
          type="search"
          aria-label="Search Flock"
          placeholder="Search Flock"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-full bg-slate-100 px-4 py-2.5 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-brand-500"
        />
      </form>
      {children}
    </aside>
  )
}
