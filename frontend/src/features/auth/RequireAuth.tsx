import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { Spinner } from '../../components/Spinner'
import { useAuth } from './useAuth'

export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <Spinner />
  if (status === 'anonymous') return <Navigate to="/login" state={{ from: location }} replace />
  return <Outlet />
}

/** Public-only pages (login/register) bounce authenticated users to where they were going. */
export function RedirectIfAuthenticated() {
  const { status } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/'

  if (status === 'loading') return <Spinner />
  if (status === 'authenticated') return <Navigate to={from} replace />
  return <Outlet />
}
