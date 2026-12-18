import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import * as authApi from '../../api/auth'
import { setUnauthorizedHandler } from '../../api/client'
import type { Me } from '../../api/types'
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUserState] = useState<Me | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  const setUser = useCallback((me: Me) => {
    setUserState(me)
    setStatus('authenticated')
  }, [])

  const clear = useCallback(() => {
    setUserState(null)
    setStatus('anonymous')
    queryClient.clear()
  }, [queryClient])

  useEffect(() => {
    setUnauthorizedHandler(clear)
    let cancelled = false
    authApi
      .fetchCsrf()
      .then(() => authApi.fetchMe())
      .then((me) => !cancelled && setUser(me))
      .catch(() => !cancelled && setStatus('anonymous'))
    return () => {
      cancelled = true
      setUnauthorizedHandler(null)
    }
  }, [clear, setUser])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      setUser,
      login: async (email, password) => setUser(await authApi.login(email, password)),
      register: async (input) => setUser(await authApi.register(input)),
      logout: async () => {
        try {
          await authApi.logout()
        } finally {
          clear()
        }
      },
    }),
    [user, status, setUser, clear],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
