import { requireAdmin } from '@lib/auth/adminGuard'
import { exportNewsletterCSV, getNewsletterSubscribers } from '@data/admin'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const url = new URL(request.url)
    const exportParam = url.searchParams.get('export')

    if (exportParam === 'csv') {
      const csv = await exportNewsletterCSV()
      return new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition':
            'attachment; filename="newsletter-subscribers.csv"',
        },
      })
    }

    const page = Math.max(
      1,
      Math.floor(Number(url.searchParams.get('page')) || 1)
    )
    const limit = Math.max(
      1,
      Math.min(100, Math.floor(Number(url.searchParams.get('limit')) || 10))
    )

    const result = await getNewsletterSubscribers({ page, limit })
    return NextResponse.json(result)
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
