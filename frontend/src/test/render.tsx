import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { render, type RenderResult } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'

import { AuthProvider } from '../features/auth/AuthProvider'
import { ThemeProvider } from '../features/theme/ThemeProvider'
import { createQueryClient } from '../lib/queryClient'
import { AppRoutes } from '../routes'

export interface RenderOptions {
  route?: string
}

export function createTestQueryClient(): QueryClient {
  return createQueryClient({
    queries: { retry: false, gcTime: Infinity },
    mutations: { retry: false },
  })
}

/** Render `ui` (or the full app routes when `ui` is omitted) with every app provider. */
export function renderWithProviders(
  ui?: ReactElement,
  { route = '/' }: RenderOptions = {},
): RenderResult & { user: UserEvent; queryClient: QueryClient } {
  const queryClient = createTestQueryClient()
  const user = userEvent.setup()
  const result = render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>
          <AuthProvider>{ui ?? <AppRoutes />}</AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  )
  return { ...result, user, queryClient }
}

export const renderApp = (route = '/') => renderWithProviders(undefined, { route })
