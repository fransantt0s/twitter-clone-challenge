import type { Config } from 'tailwindcss'

/** A theme token backed by an "R G B" CSS variable, so opacity modifiers (bg-surface/95) work. */
const token = (name: string) => `rgb(var(--color-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7ff',
          100: '#d9ecff',
          500: '#1d9bf0',
          600: '#1a8cd8',
          700: '#1576b6',
        },
        // Neutral palette: values live in src/index.css (:root = light, .dark = dark).
        surface: token('surface'),
        muted: token('muted'),
        subtle: token('subtle'),
        line: token('line'),
        'line-strong': token('line-strong'),
        fg: token('fg'),
        'fg-secondary': token('fg-secondary'),
        'fg-muted': token('fg-muted'),
        danger: token('danger'),
      },
    },
  },
  plugins: [],
} satisfies Config
