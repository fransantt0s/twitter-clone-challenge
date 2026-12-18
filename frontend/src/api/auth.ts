import { apiFetch } from './client'
import type { Me } from './types'

export interface RegisterInput {
  email: string
  username: string
  display_name: string
  password: string
}

export const fetchCsrf = () => apiFetch<void>('/auth/csrf/')
export const fetchMe = () => apiFetch<Me>('/auth/me/')
export const login = (email: string, password: string) =>
  apiFetch<Me>('/auth/login/', { method: 'POST', body: { email, password } })
export const register = (input: RegisterInput) =>
  apiFetch<Me>('/auth/register/', { method: 'POST', body: input })
export const logout = () => apiFetch<void>('/auth/logout/', { method: 'POST' })
export const updateMe = (patch: Partial<Pick<Me, 'display_name' | 'bio'>>) =>
  apiFetch<Me>('/auth/me/', { method: 'PATCH', body: patch })

export function uploadAvatar(file: File) {
  const form = new FormData()
  form.append('avatar', file)
  return apiFetch<Me>('/auth/me/avatar/', { method: 'PUT', body: form })
}
export const removeAvatar = () => apiFetch<Me>('/auth/me/avatar/', { method: 'DELETE' })
