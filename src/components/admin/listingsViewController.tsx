'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatedTabSlider } from '@components/ui/animatedTabSlider'

interface ListingsViewControllerProps {
  currentView: string
}

export function ListingsViewController({
  currentView,
}: ListingsViewControllerProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const tabs = [
    { id: 'active', label: 'Active' },
    { id: 'triage', label: 'Inbox' },
    { id: 'archived', label: 'Archived' },
  ]

  const handleTabChange = (id: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('view', id)
    params.delete('page') // Always reset pagination when changing views

    router.push(`/admin/listings?${params.toString()}`)
  }

  return (
    <div className='min-w-[300px]'>
      <AnimatedTabSlider
        tabs={tabs}
        activeTabId={currentView}
        onTabChange={handleTabChange}
      />
    </div>
  )
}
