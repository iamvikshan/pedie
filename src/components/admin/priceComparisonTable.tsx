'use client'

import { MarginIndicator } from '@components/admin/marginIndicator'
import { formatKes } from '@/lib/pricing'
import { isSafeUrl } from '@/lib/format/date'

interface CompetitorEntry {
  competitor: string
  priceKes: number
  url: string | null
}

interface ProductComparison {
  productId: string
  productName: string
  pediePriceKes: number | null
  competitors: CompetitorEntry[]
}

interface PriceComparisonTableProps {
  comparisons: ProductComparison[]
}

export function PriceComparisonTable({
  comparisons,
}: PriceComparisonTableProps) {
  if (comparisons.length === 0) {
    return (
      <div className='rounded-lg border border-border bg-surface-variant p-8 text-center'>
        <p className='text-ink-muted'>
          No price comparison data available yet.
        </p>
        <p className='mt-2 text-sm text-ink-muted'>
          Price data will appear here once the crawlers have run.
        </p>
      </div>
    )
  }

  return (
    <div className='space-y-4'>
      {comparisons.map(product => (
        <div
          key={product.productId}
          className='rounded-lg border border-border bg-surface-variant'
        >
          <div className='border-b border-border px-4 py-3'>
            <h3 className='font-medium text-ink'>{product.productName}</h3>
            {product.pediePriceKes !== null && (
              <p className='text-sm text-ink-muted'>
                Pedie price: {formatKes(product.pediePriceKes)}
              </p>
            )}
          </div>
          <table className='w-full text-left text-sm'>
            <thead>
              <tr className='border-b border-border bg-surface-variant'>
                <th className='px-4 py-2 font-medium text-ink-muted'>
                  Competitor
                </th>
                <th className='px-4 py-2 font-medium text-ink-muted'>Price</th>
                <th className='px-4 py-2 font-medium text-ink-muted'>Margin</th>
                <th className='px-4 py-2 font-medium text-ink-muted'>Link</th>
              </tr>
            </thead>
            <tbody>
              {product.competitors.map(comp => (
                <tr
                  key={comp.competitor}
                  className='border-b border-border last:border-0'
                >
                  <td className='px-4 py-2 capitalize text-ink'>
                    {comp.competitor}
                  </td>
                  <td className='px-4 py-2 text-ink'>
                    {formatKes(comp.priceKes)}
                  </td>
                  <td className='px-4 py-2'>
                    {product.pediePriceKes !== null ? (
                      <MarginIndicator
                        pediePriceKes={product.pediePriceKes}
                        competitorPriceKes={comp.priceKes}
                      />
                    ) : (
                      <span className='text-ink-muted'>—</span>
                    )}
                  </td>
                  <td className='px-4 py-2'>
                    {comp.url && isSafeUrl(comp.url) ? (
                      <a
                        href={comp.url}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='text-primary hover:underline'
                      >
                        View ↗
                      </a>
                    ) : (
                      <span className='text-ink-muted'>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
