/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:8000'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: Number(process.env.VITE_PORT ?? 5173),
    strictPort: true,
    // Bind mounts from Windows/macOS hosts don't emit file events inside Docker.
    watch: process.env.VITE_USE_POLLING === 'true' ? { usePolling: true, interval: 300 } : undefined,
    proxy: {
      // Same-origin proxy: the browser only ever talks to the Vite origin, so the
      // Django session cookie stays first-party and no CORS setup is needed.
      '/api': { target: apiTarget, changeOrigin: false },
      // Uploaded profile photos are served by Django (DEBUG) under the same origin.
      '/media': { target: apiTarget, changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/test/**', 'src/main.tsx', '**/*.d.ts', '**/*.test.{ts,tsx}'],
      thresholds: { lines: 70 },
    },
  },
})
