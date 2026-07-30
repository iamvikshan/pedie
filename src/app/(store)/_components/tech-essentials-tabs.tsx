"use client"

import { Children, isValidElement, type ReactElement } from "react"
import { Tabs, TabsList, TabsPanel, TabsTab } from "@components/ui/tabs"
import { PublicCategoriesRow } from "@schemas/supazod"
import { Section } from "@/app/(store)/_components/section"

export type TechEssentialsTabsProps = {
  categories: PublicCategoriesRow[]
  children: React.ReactNode
}

/**
 * Category tabs on the coss tabs primitive (Base UI owns active state, the
 * sliding indicator, and keyboard nav). Panel visibility is data-driven:
 * children carry data-category matching the tab value.
 */
export function TechEssentialsTabs({
  categories,
  children,
}: TechEssentialsTabsProps) {
  const defaultTab = categories[0]?.slug ?? ""

  // 1. Extract the Custom Title UI
  const TitleUI = (
    <span>
      Sound, Wearables <span className='text-primary'>& More</span>
    </span>
  )

  // 2. The Tabs for the Section header
  const TabsUI = (
    <TabsList>
      {categories.map(c => (
        <TabsTab key={c.slug} value={c.slug}>
          {c.name}
        </TabsTab>
      ))}
    </TabsList>
  )

  return (
    <Tabs defaultValue={defaultTab}>
      <Section
        title={TitleUI}
        subtitle='Complete your ecosystem with premium tech.'
        headerContent={TabsUI}
      >
        {categories.map(c => (
          <TabsPanel key={c.slug} value={c.slug}>
            <div className='w-full'>
              {Children.map(children, child => {
                if (isValidElement(child)) {
                  const element = child as ReactElement<{
                    "data-category"?: string
                  }>
                  if (element.props["data-category"] === c.slug) return child
                }
                return null
              })}
            </div>
          </TabsPanel>
        ))}
      </Section>
    </Tabs>
  )
}
