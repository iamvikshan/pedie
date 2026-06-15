import { describe, expect, test } from 'bun:test'
import { ConditionBadge } from '@components/ui/conditionBadge'
import React from 'react'
import { render, screen } from '../../utils'

describe('ConditionBadge Component', () => {
  test('renders tooltip via title attribute and sr-only label', () => {
    render(<ConditionBadge condition='excellent' />)
    const badge = screen.getByTitle('Excellent')
    expect(badge).toBeInTheDocument()
    expect(badge.className).toContain('text-badge-excellent')

    // Check sr-only label
    const srLabel = screen.getByText('Excellent')
    expect(srLabel).toBeInTheDocument()
    expect(srLabel.className).toContain('sr-only')
  })

  test('circle variant uses glassmorphed background', () => {
    render(<ConditionBadge condition='good' variant='circle' />)
    const badge = screen.getByTitle('Good')
    expect(badge.className).toContain('glass')
    expect(badge.className).toContain('rounded-full')
    expect(badge.className).toContain('p-1.5')
  })
})
