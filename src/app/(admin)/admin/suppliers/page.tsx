import { TbInfoCircle } from 'react-icons/tb'

export default function SuppliersStubPage() {
  return (
    <div className='flex min-h-[400px] flex-col items-center justify-center rounded-lg border border-border bg-surface p-6 text-center'>
      <TbInfoCircle className='mx-auto size-12 text-ink-muted' />
      <h2 className='mt-4 text-lg font-semibold text-ink'>
        Supplier & Vendor Management
      </h2>
      <p className='mt-2 max-w-sm text-sm text-ink-muted'>
        This section is reserved for managing vendor profiles, sourcing
        contracts, and wholesale cargo logistics. Sourced from external partner
        API mappings.
      </p>
    </div>
  )
}
