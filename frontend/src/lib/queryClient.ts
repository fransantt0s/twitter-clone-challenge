import { QueryClient, type DefaultOptions } from '@tanstack/react-query'

/** App-wide cache policy. Tests reuse it so they see the same caching behaviour as users. */
export const queryDefaults: DefaultOptions = {
  queries: { staleTime: 15_000, refetchOnWindowFocus: false },
}

export function createQueryClient(overrides: DefaultOptions = {}): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { ...queryDefaults.queries, ...overrides.queries },
      mutations: { ...queryDefaults.mutations, ...overrides.mutations },
    },
  })
}
