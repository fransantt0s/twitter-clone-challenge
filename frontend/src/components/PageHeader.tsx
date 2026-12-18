import type { ReactNode } from 'react'

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children?: ReactNode
}) {
  return (
    <header className="sticky top-[49px] z-10 flex items-center gap-4 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur sm:top-0">
      {children}
      <div className="min-w-0">
        <h1 className="truncate text-xl font-bold">{title}</h1>
        {subtitle && <p className="truncate text-sm text-fg-muted">{subtitle}</p>}
      </div>
    </header>
  )
}
