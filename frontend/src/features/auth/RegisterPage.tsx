import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import type { RegisterInput } from '../../api/auth'
import { Button } from '../../components/Button'
import { FormField } from '../../components/FormField'
import { fieldErrors } from '../../lib/errors'
import { AuthCard } from './AuthCard'
import { useAuth } from './useAuth'

const EMPTY: RegisterInput = { email: '', username: '', display_name: '', password: '' }

export function RegisterPage() {
  const { register } = useAuth()
  const [form, setForm] = useState<RegisterInput>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const update = (field: keyof RegisterInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [field]: e.target.value }))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setErrors({})
    try {
      await register(form)
    } catch (error) {
      setErrors(fieldErrors(error))
      setSubmitting(false)
    }
  }

  return (
    <AuthCard title="Create your account">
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
          value={form.email}
          error={errors.email}
          onChange={update('email')}
        />
        <FormField
          label="Username"
          autoComplete="username"
          required
          maxLength={15}
          value={form.username}
          error={errors.username}
          onChange={update('username')}
        />
        <FormField
          label="Display name"
          autoComplete="name"
          required
          maxLength={50}
          value={form.display_name}
          error={errors.display_name}
          onChange={update('display_name')}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          value={form.password}
          error={errors.password}
          onChange={update('password')}
        />
        <Button type="submit" disabled={submitting}>
          Sign up
        </Button>
      </form>
      <p className="mt-6 text-sm text-fg-secondary">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-brand-600 hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  )
}
