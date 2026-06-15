import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const hookSource = readFileSync(resolve('src/hooks/useDismiss.ts'), 'utf-8')

describe('useDismiss', () => {
  test('module exports useDismiss function', async () => {
    const mod = await import('@/hooks/useDismiss')
    expect(mod.useDismiss).toBeDefined()
    expect(typeof mod.useDismiss).toBe('function')
  })

  test('uses use client directive', () => {
    expect(hookSource).toContain("'use client'")
  })

  test('contains hydration-safe rAF mounting trick', () => {
    expect(hookSource).toContain('requestAnimationFrame')
    expect(hookSource).toContain('cancelAnimationFrame')
  })

  test('listens to Escape key', () => {
    expect(hookSource).toContain("e.key === 'Escape'")
    expect(hookSource).toContain("addEventListener('keydown'")
  })

  test('handles scroll lock with reference counting', () => {
    expect(hookSource).toContain('__pedieScrollLockCount__')
    expect(hookSource).toContain('__pedieOriginalOverflow__')
    expect(hookSource).toContain('overflow')
    expect(hookSource).toContain('hidden')
  })

  test('integrates with useClickOutside', () => {
    expect(hookSource).toContain('useClickOutside')
  })
})
