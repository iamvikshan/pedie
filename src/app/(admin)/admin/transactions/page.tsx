import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'
import { TbReceipt } from 'react-icons/tb'

export const metadata = {
  title: 'Transactions | Admin',
  description: 'Manage platform payment ledger and transaction records.',
}

export default function AdminTransactionsPage() {
  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Transactions'
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Transactions' },
        ]}
      />
      <div className='flex min-h-[400px] flex-col items-center justify-center rounded-lg border border-border bg-surface p-6 text-center shadow-sm'>
        <TbReceipt className='mx-auto size-12 text-ink-muted' />
        <h2 className='mt-4 text-lg font-semibold text-ink'>
          Transactions Ledger
        </h2>
        <p className='mt-2 max-w-sm text-sm text-ink-muted'>
          This section is reserved for the payment ledger, displaying records of
          payments through M-Pesa and PayPal. Sourced from the transactions
          table.
        </p>
      </div>
    </div>
  )
}
