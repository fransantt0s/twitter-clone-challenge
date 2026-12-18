import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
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
      },
    },
  },
  plugins: [],
} satisfies Config
