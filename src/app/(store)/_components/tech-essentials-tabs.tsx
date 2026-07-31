"use client"

import {
  useState,
  useMemo,
  Children,
  isValidElement,
  type ReactElement,
} from "react"
import { AnimatedTabSlider } from "@components/particles/animated-tab-slider"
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

  const activeTab =
    (categories.some((c: PublicCategoriesRow) => c.slug === selectedTab)
      ? selectedTab
      : (categories[0]?.slug ?? "")) ?? ""

  const tabOptions = useMemo(
    () => categories.map(c => ({ id: c.slug, label: c.name })),
    [categories],
  )

  // 1. Extract the Custom Title UI
  const TitleUI = (
    <span>
      Sound, Wearables <span className='text-primary'>& More</span>
    </span>
  )

  // 2. Extract the Tabs to pass to the Section Header
  const TabsUI = (
    <AnimatedTabSlider
      options={tabOptions}
      activeId={activeTab}
      onChange={setSelectedTab}
      layoutId='tech-essentials-slider'
    />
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
