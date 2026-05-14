import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const cssSource = readFileSync(resolve('src/app/globals.css'), 'utf-8')

describe('globals.css', () => {
  // --- 1. Color System Architecture ---
  test('defines primitive color palette', () => {
    expect(cssSource).toContain('--color-pedie-green: #22c55e')
    expect(cssSource).toContain('--color-pedie-blue: #3b82f6')
    expect(cssSource).toContain('--color-pedie-purple: #a855f7')
  })

  test('uses semantic aliases instead of hardcoded hexes for roles', () => {
    expect(cssSource).toContain(
      '--color-pedie-accent: var(--color-pedie-green)'
    )
    expect(cssSource).toContain(
      '--color-pedie-error: var(--color-pedie-red-dark)'
    )
    expect(cssSource).toContain(
      '--color-pedie-badge-premium: var(--color-pedie-purple)'
    )
  })

  test('ensures deprecated tokens are removed', () => {
    expect(cssSource).not.toContain('pedie-discount') // Replaced by pedie-error
  })

  // --- 2. Tailwind v4 Utilities & Glassmorphism ---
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
    expect(cssSource).toContain('--color-pedie-glass-border:')
    expect(cssSource).toContain('--color-pedie-glass-hover:')
  })

  // --- 3. Layout & Containers ---
  test('pedie-container uses @utility syntax with responsive max-widths', () => {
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

  // --- 4. Global Base Styles ---
  test('html element has overflow-x hidden to prevent horizontal scroll', () => {
    expect(cssSource).toMatch(/html\s*\{[^}]*overflow-x:\s*hidden/)
  })
})
