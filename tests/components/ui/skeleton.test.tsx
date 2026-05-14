import { describe, expect, test } from 'bun:test'

const src = await Bun.file('src/components/skeletons/skeleton.tsx').text()

describe('Skeleton Component', () => {
  test('module exports Skeleton function', async () => {
    const mod = await import('@components/skeletons/skeleton')
    expect(mod.Skeleton).toBeDefined()
    expect(typeof mod.Skeleton).toBe('function')
  })

  test('uses animate-pulse class', () => {
    expect(src).toContain('animate-pulse')
  })

  test('has accessible role and aria-label', () => {
    expect(src).toContain("role='status'")
    expect(src).toContain("aria-label='Loading'")
  })

  test('accepts className prop', () => {
    expect(src).toContain('className')
  })
})
