import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const cssSource = readFileSync(resolve('src/app/globals.css'), 'utf-8')

describe('globals.css', () => {
  // --- 1. Primitive Token Checks ---
  test('defines primitive paint palette without brand prefixes', () => {
    expect(cssSource).toContain('--color-green-base: #22c55e')
    expect(cssSource).toContain('--color-blue-dark: #2563eb')
    expect(cssSource).toContain('--color-purple-base: #a855f7')
  })

  // --- 2. Semantic Token Checks ---
  test('uses semantic aliases instead of hardcoded hexes for roles', () => {
    expect(cssSource).toContain('--color-primary: var(--color-green-base)')
    expect(cssSource).toContain('--color-error: var(--color-red-dark)')
    expect(cssSource).toContain(
      '--color-badge-premium: var(--color-purple-base)'
    )
  })

  test('ensures deprecated brand tokens are removed', () => {
    expect(cssSource).not.toContain('pedie-discount')
    expect(cssSource).not.toContain('pedie-accent')
    expect(cssSource).not.toContain('--color-pedie-blue')
  })

  // --- 3. Tailwind v4 Utilities & Glassmorphism ---
  test('custom classes use Tailwind v4 @utility syntax', () => {
    expect(cssSource).toContain('@utility glass {')
    expect(cssSource).toContain('@utility glass-search {')
    expect(cssSource).toContain('@utility glass-depth {')
  })

  test('glass utilities use Apple-like Vibrancy (24px blur + 150% saturation)', () => {
    expect(cssSource).toContain('blur(24px)')
    expect(cssSource).toContain('saturate(150%)')
    expect(cssSource).not.toContain('blur(16px)')
  })

  test('glass-search utility has inset box-shadow for sunken effect', () => {
    expect(cssSource).toContain('inset 0 2px 4px')
  })

  test('glass utilities contain dark mode overrides using native CSS nesting', () => {
    // Tailwind v4 @utility handles dark mode via `.dark & { ... }`
    expect(cssSource).toContain('.dark & {')
  })

  test('defines light and dark glass border tokens', () => {
    // Note: pedie- prefix was removed here too!
    expect(cssSource).toContain('--color-glass-border:')
    expect(cssSource).toContain('--color-glass-hover:')
  })

  // --- 4. Layout & Containers ---
  test('pedie-container uses @utility syntax with responsive max-widths', () => {
    // We intentionally kept the pedie-container name as it is a layout specific class
    expect(cssSource).toContain('@utility pedie-container {')
    expect(cssSource).toContain('max-width: 1024px')
    expect(cssSource).toContain('max-width: 1280px')
  })

  test('pedie-container has auto margins and responsive padding', () => {
    expect(cssSource).toContain('margin-left: auto')
    expect(cssSource).toContain('margin-right: auto')
    // mobile: 1.25rem, sm+: 2rem
    expect(cssSource).toContain('padding-left: 1.25rem')
    expect(cssSource).toContain('padding-left: 2rem')
  })

  // --- 5. Global Base Styles ---
  test('html element has overflow-x hidden to prevent horizontal scroll', () => {
    expect(cssSource).toMatch(/html\s*\{[^}]*overflow-x:\s*hidden/)
  })
})
