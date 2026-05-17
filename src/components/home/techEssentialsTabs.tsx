'use client'

import {
  useState,
  ReactNode,
  Children,
  isValidElement,
  ReactElement,
} from 'react'

interface Category {
  id: string
  name: string
  slug: string
}

interface Props {
  categories: Category[]
  children: ReactNode
}

export function TechEssentialsTabs({ categories, children }: Props) {
  const [selectedTab, setSelectedTab] = useState<string | null>(null)
  const activeTab = categories.some(c => c.slug === selectedTab)
    ? selectedTab
    : (categories[0]?.slug ?? '')

  return (
    <section className='w-full py-12 md:py-16'>
      <div className='pedie-container mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6'>
        <div>
          <h2 className='text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
            Sound, Wearables <span className='text-primary'>& More</span>
          </h2>
          <p className='text-ink-muted mt-2 text-lg'>
            Complete your ecosystem with premium tech.
          </p>
        </div>

        <div className='flex gap-2 overflow-x-auto hide-scrollbar pb-2 md:pb-0'>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedTab(cat.slug)}
              className={`whitespace-nowrap px-6 py-2.5 rounded-full text-sm font-bold transition-all active:scale-95 ${
                activeTab === cat.slug
                  ? 'bg-ink text-surface shadow-md'
                  : 'bg-surface-variant text-ink-muted hover:bg-surface-variant/80 hover:text-ink'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div className='w-full'>
        {Children.map(children, child => {
          if (isValidElement(child)) {
            const element = child as ReactElement<Record<string, unknown>>
            const dataCategory = element.props['data-category']

            if (typeof dataCategory === 'string') {
              const isVisible = activeTab !== '' && dataCategory === activeTab
              return (
                <div
                  className={
                    isVisible
                      ? 'block animate-in fade-in duration-500'
                      : 'hidden'
                  }
                >
                  {child}
                </div>
              )
            }
          }
          return child
        })}
      </div>
    </section>
  )
}
