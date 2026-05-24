import type { Json } from '@app-types/database'
import type { ProductDeepDiveProps } from '@app-types/ui/components'

function isRecord(value: Json | null): value is Record<string, Json> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function formatSpec(value: Json | null | undefined): string {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) return value.map(String).join(', ')
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ')
  }
  return String(value)
}

export function ProductDeepDive({ description, specs }: ProductDeepDiveProps) {
  const hasOverview = description && description.length > 0
  const hasSpecs = specs && isRecord(specs) && Object.keys(specs).length > 0

  if (!hasOverview && !hasSpecs) return null

  return (
    <div className='grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8'>
      {/* OVERVIEW SECTION */}
      {hasOverview && (
        <div
          className={`flex flex-col gap-6 rounded-3xl border border-border/50 bg-surface-variant/30 p-8 shadow-sm lg:p-12 ${
            !hasSpecs ? 'lg:col-span-3' : 'lg:col-span-2'
          }`}
        >
          <h2 className='text-2xl font-extrabold tracking-tight text-ink md:text-3xl'>
            Overview
          </h2>
          <p className='text-base leading-relaxed text-ink-muted md:text-lg whitespace-pre-wrap'>
            {description}
          </p>
        </div>
      )}

      {/* TECH SPECS SECTION */}
      {hasSpecs && (
        <div
          className={`flex flex-col rounded-3xl border border-border/50 bg-surface-variant/30 p-8 shadow-sm ${
            !hasOverview ? 'lg:col-span-3' : 'lg:col-span-1'
          }`}
        >
          <h2 className='mb-6 text-xl font-extrabold tracking-tight text-ink'>
            Tech Specs
          </h2>
          <dl className='flex flex-col'>
            {Object.entries(specs as Record<string, Json>).map(
              ([key, value], index) => {
                const isLast =
                  index ===
                  Object.keys(specs as Record<string, Json>).length - 1
                return (
                  <div
                    key={key}
                    className={`flex items-start justify-between gap-4 py-3 ${
                      !isLast ? 'border-b border-border/50' : ''
                    }`}
                  >
                    <dt className='text-sm font-medium capitalize text-ink-muted shrink-0 pt-0.5'>
                      {key.replace(/_/g, ' ')}
                    </dt>
                    <dd className='text-sm font-bold text-ink text-right text-wrap break-words'>
                      {formatSpec(value)}
                    </dd>
                  </div>
                )
              }
            )}
          </dl>
        </div>
      )}
    </div>
  )
}
