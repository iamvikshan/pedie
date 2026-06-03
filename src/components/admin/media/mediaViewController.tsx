'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatedTabSlider } from '@components/ui/animatedTabSlider'

interface MediaViewControllerProps {
  currentView: string
}

export function MediaViewController({ currentView }: MediaViewControllerProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const tabs = [
    { id: 'catalog', label: 'Catalog Assets' },
    { id: 'maintenance', label: 'Maintenance' },
  ]

  const activeTabId = currentView === 'maintenance' ? 'maintenance' : 'catalog'

  const handleTabChange = (id: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('view', id)
    params.delete('page') // Always reset pagination when changing views

    router.push(`/admin/media?${params.toString()}`)
  }

  return (
    <div className='min-w-[300px]'>
      <AnimatedTabSlider
        tabs={tabs}
        activeTabId={activeTabId}
        onTabChange={handleTabChange}
      />
    </div>
  )
}
