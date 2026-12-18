import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '../../components/Button'
import { FormField } from '../../components/FormField'
import { fieldErrors } from '../../lib/errors'
import { AuthCard } from './AuthCard'
import { useAuth } from './useAuth'

export function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setErrors({})
    try {
      await login(email, password)
    } catch (error) {
      setErrors(fieldErrors(error))
      setSubmitting(false)
    }
  }

  return (
    <AuthCard title="Log in">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {errors.detail && (
          <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm text-danger">
            {errors.detail}
          </p>
        )}
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          error={errors.email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          error={errors.password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button type="submit" disabled={submitting}>
          Log in
        </Button>
      </form>
      <p className="mt-6 text-sm text-fg-secondary">
        New here?{' '}
        <Link to="/register" className="font-semibold text-brand-600 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthCard>
  )
}
