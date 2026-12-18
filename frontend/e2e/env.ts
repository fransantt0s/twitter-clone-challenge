import { existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const repoRoot = path.resolve(here, '..', '..')
export const backendDir = path.join(repoRoot, 'backend')

// Pick up E2E_DATABASE_URL etc. from the repo-root .env when present (Node >= 20.12).
const envFile = path.join(repoRoot, '.env')
if (existsSync(envFile)) process.loadEnvFile(envFile)

export const E2E_BACKEND_PORT = 8001
export const E2E_FRONTEND_PORT = 5174

/** The venv's Python if it exists, otherwise `python` on PATH (CI / Docker). */
export function backendPython(): string {
  if (process.env.E2E_PYTHON) return process.env.E2E_PYTHON
  const candidates = [
    path.join(backendDir, '.venv', 'Scripts', 'python.exe'),
    path.join(backendDir, '.venv', 'bin', 'python'),
  ]
  return candidates.find((candidate) => existsSync(candidate)) ?? 'python'
}

export const backendEnv: Record<string, string> = {
  DATABASE_URL: process.env.E2E_DATABASE_URL ?? 'postgres://flock:flock@localhost:5432/flock_e2e',
  DJANGO_DEBUG: 'True',
  DJANGO_ALLOWED_HOSTS: 'localhost,127.0.0.1',
  CSRF_TRUSTED_ORIGINS: `http://localhost:${E2E_FRONTEND_PORT}`,
  AUTH_THROTTLE_RATE: '1000/min',
  // Uploaded photos from E2E runs go to a temp dir, never into the repo.
  MEDIA_ROOT: path.join(os.tmpdir(), 'flock-e2e-media'),
}
