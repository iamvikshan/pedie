import { describe, expect, test } from 'bun:test'
import React from 'react'
import { render } from '../../../utils'
import { Select } from '@components/ui/inputs/select'

describe('Select input indicator', () => {
  test('renders a non-interactive chevron with room for the icon', () => {
    const { container, getByTestId } = render(
      <Select data-testid='select'>
        <option value='a'>A</option>
      </Select>
    )

    const select = getByTestId('select')
    expect(select.className).toContain('appearance-none')
    expect(select.className).toContain('pr-10')

    const icon = container.querySelector('svg')
    expect(icon).not.toBeNull()
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
    expect(icon?.className.baseVal || icon?.className).toContain(
      'pointer-events-none'
    )
  })
})
