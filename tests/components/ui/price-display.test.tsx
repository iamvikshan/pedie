import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import React from 'react'
import { PriceDisplay } from '@components/ui/priceDisplay'
import { getCardPricing } from '@lib/pricing/cardPricing'
import { render, screen } from '../../utils'

const src = readFileSync(resolve('src/components/ui/priceDisplay.tsx'), 'utf-8')

describe('PriceDisplay (detail variant)', () => {
  test('shows formatted price', () => {
    render(
      <PriceDisplay
        variant='detail'
        priceKes={45000}
        originalPriceKes={45000}
        isPreorder={false}
      />
    )
    expect(screen.getByText(/45,000/)).toBeInTheDocument()
  })

  test('does not show discount badge or strikethrough when originalPriceKes is null', () => {
    const { container } = render(
      <PriceDisplay
        variant='detail'
        priceKes={45000}
        originalPriceKes={null}
        isPreorder={false}
      />
    )
    expect(screen.getByText(/45,000/)).toBeInTheDocument()
    expect(container.textContent).not.toContain('%')
    expect(container.innerHTML).not.toContain('line-through')
  })

  test('does not show discount badge or strikethrough when prices are equal', () => {
    const { container } = render(
      <PriceDisplay
        variant='detail'
        priceKes={50000}
        originalPriceKes={50000}
        isPreorder={false}
      />
    )
    expect(screen.getByText(/50,000/)).toBeInTheDocument()
    expect(container.innerHTML).not.toContain('line-through')
  })

  test('shows discount when original > current', () => {
    const { container } = render(
      <PriceDisplay
        variant='detail'
        priceKes={45000}
        originalPriceKes={55000}
        isPreorder={false}
      />
    )
    expect(screen.getByText(/45,000/)).toBeInTheDocument()
    expect(screen.getByText(/55,000/)).toBeInTheDocument()
    expect(screen.getByText(/-18%/)).toBeInTheDocument()
    expect(container.textContent).toContain('18%')
    const strikethrough = screen.getByText(/55,000/)
    expect(strikethrough.className).toContain('line-through')
  })

  test('shows deposit info for preorder', () => {
    render(
      <PriceDisplay
        variant='detail'
        priceKes={45000}
        originalPriceKes={55000}
        isPreorder={true}
      />
    )
    expect(screen.getByText(/Preorder Deposit/)).toBeInTheDocument()
    // 5% of 45000 = 2250
    expect(screen.getByText(/2,250/)).toBeInTheDocument()
  })

  test('shows higher deposit for expensive items', () => {
    render(
      <PriceDisplay
        variant='detail'
        priceKes={100000}
        originalPriceKes={120000}
        isPreorder={true}
      />
    )
    expect(screen.getByText(/Preorder Deposit/)).toBeInTheDocument()
    // 10% of 100000 = 10000
    expect(screen.getByText(/10,000/)).toBeInTheDocument()
  })

  test('does not show deposit info when not preorder', () => {
    render(
      <PriceDisplay
        variant='detail'
        priceKes={45000}
        originalPriceKes={55000}
        isPreorder={false}
      />
    )
    expect(screen.queryByText(/Preorder Deposit/)).not.toBeInTheDocument()
  })
})

describe('PriceDisplay (card variant)', () => {
  test('non-sale renders single accent price', () => {
    const pricing = getCardPricing({ price_kes: 30000, sale_price_kes: null })
    const { container } = render(
      <PriceDisplay variant='card' pricing={pricing} />
    )
    expect(screen.getByText(/30,000/)).toBeInTheDocument()
    expect(container.innerHTML).not.toContain('line-through')
    expect(container.textContent).not.toContain('%')
  })

  test('sale renders discount pill and strikethrough original', () => {
    const pricing = getCardPricing({
      price_kes: 50000,
      sale_price_kes: 40000,
    })
    render(<PriceDisplay variant='card' pricing={pricing} />)
    expect(screen.getByText(/40,000/)).toBeInTheDocument()
    expect(screen.getByText(/50,000/)).toBeInTheDocument()
    expect(screen.getByText('-20%')).toBeInTheDocument()
    const strikethrough = screen.getByText(/50,000/)
    expect(strikethrough.className).toContain('line-through')
  })

  test('defaults to card variant when variant prop omitted', () => {
    const pricing = getCardPricing({ price_kes: 12000, sale_price_kes: null })
    render(<PriceDisplay pricing={pricing} />)
    expect(screen.getByText(/12,000/)).toBeInTheDocument()
  })
})

describe('PriceDisplay source', () => {
  test('server component (no use client)', () => {
    expect(src).not.toContain("'use client'")
    expect(src).not.toContain('"use client"')
  })

  test('uses @lib/pricing helpers', () => {
    expect(src).toContain('@lib/pricing')
    expect(src).toContain('getCardPricing')
  })

  test('exports a single PriceDisplay component', () => {
    expect(src).toContain('export function PriceDisplay')
  })
})
