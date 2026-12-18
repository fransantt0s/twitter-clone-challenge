import { execFileSync } from 'node:child_process'

import { backendDir, backendEnv, backendPython } from './env'

/** Fresh, deterministic data for every run: migrate the E2E database and re-seed it. */
export default function globalSetup(): void {
  const run = (...args: string[]) =>
    execFileSync(backendPython(), ['manage.py', ...args], {
      cwd: backendDir,
      env: { ...process.env, ...backendEnv },
      stdio: 'inherit',
    })
  run('migrate', '--noinput')
  run('seed', '--reset')
}
