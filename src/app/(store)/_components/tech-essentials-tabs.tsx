"use client"

import {
  useState,
  useCallback,
  Children,
  isValidElement,
  type ReactElement,
} from "react"
import { PublicCategoriesRow } from "@schemas/supazod"
import { Section } from "@/app/(store)/_components/section"

export type TechEssentialsTabsProps = {
  categories: PublicCategoriesRow[]
  children: React.ReactNode
}

export function TechEssentialsTabs({
  categories,
  children,
}: TechEssentialsTabsProps) {
  const [selectedTab, setSelectedTab] = useState<string | null>(null)

  const activeTab = categories.some(
    (c: PublicCategoriesRow) => c.slug === selectedTab,
  )
    ? selectedTab
    : (categories[0]?.slug ?? "")

  // 1. Extract the Custom Title UI
  const TitleUI = (
    <span>
      Sound, Wearables <span className='text-primary'>& More</span>
    </span>
  )

  // 2. Extract the Tabs to pass to the Section Header
  const TabsUI = (
    <div className='flex gap-2 overflow-x-auto hide-scrollbar pb-2 md:pb-0 max-w-full'>
      {categories.map((cat: PublicCategoriesRow) => (
        <TabButton
          key={cat.id}
          cat={cat}
          isSelected={activeTab === cat.slug}
          onClick={setSelectedTab}
        />
      ))}
    </div>
  )

  return (
    <Section
      title={TitleUI}
      subtitle='Complete your ecosystem with premium tech.'
      headerContent={TabsUI}
    >
      <div className='w-full'>
        {Children.map(children, child => {
          if (isValidElement(child)) {
            const element = child as ReactElement<{ "data-category"?: string }>
            const dataCategory = element.props["data-category"]

            if (typeof dataCategory === "string") {
              const isVisible = activeTab !== "" && dataCategory === activeTab
              return (
                <div
                  className={
                    isVisible
                      ? "block animate-in fade-in duration-500"
                      : "hidden"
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
    </Section>
  )
}

type TabButtonProps = {
  cat: PublicCategoriesRow
  isSelected: boolean
  onClick: (slug: string | null) => void
}

function TabButton({ cat, isSelected, onClick }: TabButtonProps) {
  const handleClick = useCallback(() => {
    onClick(cat.slug)
  }, [onClick, cat.slug])

  return (
    <button
      onClick={handleClick}
      className={`whitespace-nowrap px-6 py-2.5 rounded-full text-sm font-bold transition-all active:scale-95 ${
        isSelected
          ? "bg-ink text-surface shadow-md"
          : "bg-surface-variant text-ink-muted hover:bg-surface-variant/80 hover:text-ink"
      }`}
    >
      {cat.name}
    </button>
  )
}
