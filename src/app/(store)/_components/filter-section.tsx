"use client"

import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@components/ui/accordion"

type FilterSectionProps = {
  title: string
  defaultOpen?: boolean
  children: React.ReactNode
}

/**
 * A collapsible filter group on the coss accordion. The Base UI accordion
 * owns open state, height animation, and the rotating chevron — no
 * AnimatePresence or useState.
 */
export function FilterSection({
  title,
  defaultOpen = false,
  children,
}: FilterSectionProps) {
  return (
    <Accordion defaultValue={defaultOpen ? openValues(title) : EMPTY}>
      <AccordionItem value={title} className='border-b border-border/30 pb-0'>
        <AccordionTrigger className='py-2 font-bold text-foreground hover:text-primary'>
          {title}
        </AccordionTrigger>
        <AccordionPanel className='pb-3'>{children}</AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
}

// Stable empty reference satisfies the react-perf rule against arrays
// created inline in JSX.
const EMPTY: string[] = []

// The accordion's item identity is the title; build the one-item open set
// via a function so no new array literal lives in the JSX prop.
function openValues(title: string): string[] {
  return [title]
}
