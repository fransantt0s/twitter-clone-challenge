import { createContext } from 'react'

import type { RegisterInput } from '../../api/auth'
import type { Me } from '../../api/types'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  user: Me | null
  status: AuthStatus
  login: (email: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => Promise<void>
  setUser: (me: Me) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
