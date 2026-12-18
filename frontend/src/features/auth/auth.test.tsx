import { act, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { apiFetch } from '../../api/client'
import { loginAs } from '../../test/fixtures'
import { api } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

describe('authentication flow', () => {
  it('logs in and lands on home', async () => {
    const { user } = renderApp('/login')

    await user.type(await screen.findByLabelText('Email'), 'demo@flock.dev')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument()
  })

  it('shows error on invalid credentials', async () => {
    const { user } = renderApp('/login')

    await user.type(await screen.findByLabelText('Email'), 'demo@flock.dev')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.')
  })

  it('registers and lands on home', async () => {
    const { user } = renderApp('/register')

    await user.type(await screen.findByLabelText('Email'), 'new@flock.dev')
    await user.type(screen.getByLabelText('Username'), 'newbie')
    await user.type(screen.getByLabelText('Display name'), 'New Bie')
    await user.type(screen.getByLabelText('Password'), 'a-strong-passphrase')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument()
  })

  it('shows field errors from the API on register', async () => {
    const { user } = renderApp('/register')

    await user.type(await screen.findByLabelText('Email'), 'new@flock.dev')
    await user.type(screen.getByLabelText('Username'), 'taken')
    await user.type(screen.getByLabelText('Display name'), 'Someone')
    await user.type(screen.getByLabelText('Password'), 'a-strong-passphrase')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(await screen.findByText('This username is already taken.')).toBeInTheDocument()
  })

  it('redirects anonymous users from / to /login', async () => {
    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('returns to the intended page after logging in', async () => {
    const { user } = renderApp('/settings/profile')

    await user.type(await screen.findByLabelText('Email'), 'demo@flock.dev')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { name: 'Edit profile' })).toBeInTheDocument()
  })

  it('redirects to login on 401 and returns after login', async () => {
    loginAs()
    const { user } = renderApp('/settings/profile')
    await screen.findByRole('heading', { name: 'Edit profile' })

    server.use(http.get(api('/expired/'), () => HttpResponse.json({}, { status: 401 })))
    await act(async () => {
      await apiFetch('/expired/').catch(() => undefined)
    })

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Email'), 'demo@flock.dev')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('heading', { name: 'Edit profile' })).toBeInTheDocument()
  })

  it('logs out', async () => {
    loginAs()
    const { user } = renderApp('/')

    await user.click(await screen.findByRole('button', { name: 'Account menu' }))
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })
})
