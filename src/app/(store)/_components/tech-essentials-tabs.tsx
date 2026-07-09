"use client"

import { useState, Children, isValidElement, type ReactElement } from "react"
import { PublicCategoriesRow } from "@app-types/supazod"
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
        <button
          key={cat.id}
          onClick={() => {
            setSelectedTab(cat.slug)
          }}
          className={`whitespace-nowrap px-6 py-2.5 rounded-full text-sm font-bold transition-all active:scale-95 ${
            activeTab === cat.slug
              ? "bg-ink text-surface shadow-md"
              : "bg-surface-variant text-ink-muted hover:bg-surface-variant/80 hover:text-ink"
          }`}
        >
          {cat.name}
        </button>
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
