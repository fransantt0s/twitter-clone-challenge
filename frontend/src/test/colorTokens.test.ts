import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return name === 'test' ? [] : sourceFiles(full)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : []
  })
}

// Neutral colours must come from the theme tokens (surface, line, fg, ...) so dark mode
// stays complete. Brand/accent colours and photo overlays are allowed.
const HARD_CODED_NEUTRAL =
  /\b(?:bg|text|border|ring|divide|placeholder:text)-(?:white|slate-\d{2,3})\b/g

describe('colour tokens', () => {
  it('no component hard-codes a neutral colour class', () => {
    const offenders = sourceFiles(srcDir).flatMap((file) => {
      const matches = readFileSync(file, 'utf8').match(HARD_CODED_NEUTRAL) ?? []
      return matches
        .filter((m) => m !== 'text-white') // text on brand-coloured or dark-overlay buttons
        .map((m) => `${path.relative(srcDir, file)}: ${m}`)
    })

    expect(offenders).toEqual([])
  })
})
