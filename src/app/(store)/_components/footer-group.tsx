"use client"

import Link from "next/link"
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@components/ui/accordion"

type FooterGroupProps = {
  title: string
  links: readonly { readonly label: string; readonly href: string }[]
}

/**
 * One collapsible footer column, on mobile only.
 *
 * SPLIT OUT SO THE FOOTER STAYS A SERVER COMPONENT. `Accordion` is a client
 * primitive, and importing it into `footer.tsx` would push the whole footer —
 * four static link lists, the brand plate, the payment marks — across the
 * boundary to hydrate. Only the disclosure needs to be interactive, so only the
 * disclosure ships.
 *
 * It replaces a native `<details>`, which worked but drifted: its own open/close
 * behaviour, its own motion, none of it sharing the tokens every other
 * disclosure uses. `pedie/no-native-disclosure` is what catches the drift.
 *
 * Each column is its own `Accordion` root, so opening Help does not close Shop —
 * four independent disclosures, which is what `<details>` gave and what a
 * shopper hunting one link expects.
 */
export function FooterGroup({ title, links }: FooterGroupProps) {
  return (
    <Accordion className='border-b border-border/50 md:hidden'>
      <AccordionItem value={title} className='border-b-0'>
        <AccordionTrigger className='py-4 text-sm font-bold text-foreground'>
          {title}
        </AccordionTrigger>
        <AccordionPanel className='pt-0 pb-4'>
          <ul className='flex flex-col gap-3 pl-2 text-sm text-muted-foreground'>
            {links.map(link => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className='block py-1 transition-colors hover:text-foreground'
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
}
