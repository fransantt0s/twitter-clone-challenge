import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest'

import { resetDb } from './fixtures'
import { server } from './server'

// The full suite runs files in parallel; give async queries headroom on loaded CI machines.
configure({ asyncUtilTimeout: 3000 })

// jsdom has no object URLs; the composer uses them for local image previews.
Object.assign(URL, {
  createObjectURL: (blob: Blob) => `blob:mock/${(blob as File).name ?? 'file'}`,
  revokeObjectURL: () => undefined,
})

// jsdom replaces FormData/File/Blob with its own classes, which Node's fetch (used by MSW)
// can't serialize: multipart uploads would arrive as "[object FormData]". Use Node's.
const NodeFormData = (
  await new Response('x=1', {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  }).formData()
).constructor
Object.assign(globalThis, {
  FormData: NodeFormData,
  File: (await import('node:buffer')).File,
  Blob: (await import('node:buffer')).Blob,
})

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => resetDb())
afterEach(() => {
  cleanup()
  server.resetHandlers()
  document.cookie = 'csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
})
afterAll(() => server.close())
