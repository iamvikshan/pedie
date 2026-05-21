import { TbCheck, TbDeviceMobile, TbPlug, TbBox, TbPin } from 'react-icons/tb'
import type { Json } from '@app-types/database'

interface ProductDeepDiveProps {
  description: string | null
  keyFeatures: string[] | null
  specs: Json | null
}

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

export function ProductDeepDive({
  description,
  keyFeatures,
  specs,
}: ProductDeepDiveProps) {
  const hasOverview =
    (description && description.length > 0) ||
    (keyFeatures && keyFeatures.length > 0)
  const hasSpecs = specs && isRecord(specs) && Object.keys(specs).length > 0

  if (!hasOverview && !hasSpecs) return null

  return (
    <div className='grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8'>
      {/* LEFT COLUMN: Overview (Spans 2 columns on Desktop) */}
      {hasOverview && (
        <div className='flex flex-col gap-10 rounded-3xl border border-border/50 bg-surface-variant/30 p-8 shadow-sm lg:col-span-2 lg:p-12'>
          <h2 className='text-2xl font-extrabold tracking-tight text-ink md:text-3xl'>
            Overview
          </h2>

          {description && (
            <p className='text-base leading-relaxed text-ink-muted md:text-lg'>
              {description}
            </p>
          )}

          {keyFeatures && keyFeatures.length > 0 && (
            <div>
              <h3 className='mb-6 text-sm font-bold uppercase tracking-widest text-ink'>
                Key Features
              </h3>
              <ul className='grid grid-cols-1 gap-6 sm:grid-cols-2'>
                {keyFeatures.map(feature => (
                  <li key={feature} className='flex items-start gap-4'>
                    <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary'>
                      <TbCheck className='h-6 w-6' aria-hidden='true' />
                    </div>
                    <span className='pt-2 text-base font-bold leading-tight text-ink'>
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* RIGHT COLUMN: Stacked Specs & What's in the Box */}
      <div className='flex flex-col gap-6 lg:col-span-1 lg:gap-8'>
        {/* TOP RIGHT: Specs */}
        {hasSpecs && (
          <div className='flex flex-col rounded-3xl border border-border/50 bg-surface-variant/30 p-8 shadow-sm'>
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
                      // Changed items-center to items-start so text aligns nicely if it wraps to multiple lines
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

        {/* BOTTOM RIGHT: What's in the Box */}
        <div className='flex flex-col rounded-3xl border border-border/50 bg-surface-variant/30 p-8 shadow-sm'>
          <h2 className='mb-4 text-xl font-extrabold tracking-tight text-ink'>
            In the Box
          </h2>
          <p className='mb-6 text-sm text-ink-muted'>
            To reduce e-waste, our devices are shipped in custom, secure Pedie
            packaging.
          </p>
          <ul className='flex flex-col gap-4'>
            <li className='flex items-center gap-4'>
              <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-variant text-ink'>
                <TbDeviceMobile className='h-5 w-5' />
              </div>
              <span className='text-sm font-bold text-ink'>The Device</span>
            </li>
            <li className='flex items-center gap-4'>
              <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-variant text-ink'>
                <TbPlug className='h-5 w-5' />
              </div>
              <span className='text-sm font-bold text-ink'>Charging Cable</span>
            </li>
            <li className='flex items-center gap-4'>
              <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-variant text-ink'>
                <TbBox className='h-5 w-5' />
              </div>
              <span className='text-sm font-bold text-ink'>
                Secure Packaging
              </span>
            </li>
            <li className='flex items-center gap-4'>
              <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-variant text-ink'>
                <TbPin className='h-5 w-5' />
              </div>
              <span className='text-sm font-bold text-ink'>
                SIM Ejector Tool
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}
