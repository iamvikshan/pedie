import { describe, expect, test } from 'bun:test'
import React from 'react'
import { BaseCard } from '@components/ui/baseCard'
import { mockNextImage, mockNextLink, render, screen } from '../../utils'

mockNextLink()
mockNextImage()

describe('BaseCard', () => {
  test('renders as a Link (<a>) by default with the given href', () => {
    render(
      <BaseCard
        href='/products/foo'
        ariaLabel='View Foo'
        title='Foo'
        image='/img.jpg'
        footer={<span>KES 100</span>}
      />
    )
    const link = screen.getByRole('link', { name: /View Foo/i })
    expect(link).toHaveAttribute('href', '/products/foo')
    // no target/rel on internal Link
    expect(link).not.toHaveAttribute('target')
  })

  test('renders as an external <a target="_blank"> when target is provided', () => {
    render(
      <BaseCard
        href='https://example.com'
        target='_blank'
        ariaLabel='External'
        title='External'
        image='/img.jpg'
        footer={<span>KES 1</span>}
      />
    )
    const link = screen.getByRole('link', { name: /External/i })
    expect(link).toHaveAttribute('href', 'https://example.com')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  test('accepts a custom rel value when provided', () => {
    render(
      <BaseCard
        href='https://example.com'
        target='_blank'
        rel='nofollow sponsored'
        ariaLabel='Sponsored'
        title='Sponsored'
        image='/img.jpg'
        footer={<span>KES 1</span>}
      />
    )
    const link = screen.getByRole('link', { name: /Sponsored/i })
    expect(link).toHaveAttribute('rel', 'nofollow sponsored')
  })

  test('renders the fallback icon when no image is provided', () => {
    const { container } = render(
      <BaseCard
        href='/p/x'
        ariaLabel='No image'
        title='No image'
        footer={<span>KES 1</span>}
      />
    )
    // no <img> emitted
    expect(container.querySelector('img')).toBeNull()
    // title rendered
    expect(screen.getByText('No image')).toBeInTheDocument()
  })

  test('renders a custom fallback icon when provided', () => {
    render(
      <BaseCard
        href='/p/x'
        ariaLabel='Custom'
        title='Custom'
        fallbackIcon={<span data-testid='custom-fallback'>X</span>}
        footer={<span>KES 1</span>}
      />
    )
    expect(screen.getByTestId('custom-fallback')).toBeInTheDocument()
  })

  test('renders badges in the top-left and top-right slots', () => {
    render(
      <BaseCard
        href='/p/x'
        ariaLabel='With badges'
        title='With badges'
        image='/img.jpg'
        badges={{
          topLeft: <span data-testid='tl'>L</span>,
          topRight: <span data-testid='tr'>R</span>,
        }}
        footer={<span>KES 1</span>}
      />
    )
    expect(screen.getByTestId('tl')).toBeInTheDocument()
    expect(screen.getByTestId('tr')).toBeInTheDocument()
  })

  test('renders the footer slot', () => {
    render(
      <BaseCard
        href='/p/x'
        ariaLabel='Footer slot'
        title='Footer slot'
        image='/img.jpg'
        footer={<span data-testid='footer'>Footer</span>}
      />
    )
    expect(screen.getByTestId('footer')).toBeInTheDocument()
  })

  test('uses the provided imageAlt when given', () => {
    render(
      <BaseCard
        href='/p/x'
        ariaLabel='Alt test'
        title='Alt test'
        image='/img.jpg'
        imageAlt='descriptive alt'
        footer={<span>KES 1</span>}
      />
    )
    expect(screen.getByAltText('descriptive alt')).toBeInTheDocument()
  })

  test('falls back to title as alt when no imageAlt given', () => {
    render(
      <BaseCard
        href='/p/x'
        ariaLabel='Alt fallback'
        title='Pretty Title'
        image='/img.jpg'
        footer={<span>KES 1</span>}
      />
    )
    expect(screen.getByAltText('Pretty Title')).toBeInTheDocument()
  })
})
