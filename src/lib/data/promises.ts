export interface PromiseData {
  id: string
  label: string
  title: string
  description: string
  icon: 'shield' | 'truck' | 'award' | 'exchange' | 'tool'
  buttonText?: string
  buttonHref?: string
}

export const promises: PromiseData[] = [
  {
    id: 'founder-qa',
    label: 'QA Inspection',
    title: 'Quality Assurance',
    description:
      'Every single device undergoes a rigorous up to 10-point personal inspection and software validation before release.',
    icon: 'shield',
    buttonText: 'Quality Standards',
    buttonHref: '/quality',
  },
  {
    id: 'free-delivery',
    label: 'Logistics',
    title: 'Free Nairobi Delivery',
    description:
      'Enjoy free delivery within Nairobi or free pickup at our central hub. Rapid shipping options available nationwide.',
    icon: 'truck',
  },
  {
    id: 'warranty',
    label: 'Protection',
    title: 'Tiered Warranty',
    description:
      'Shop with absolute peace of mind. We provide up to 12 months certified warranty covering manufacturing defects.',
    icon: 'award',
    buttonText: 'Warranty Policy',
    buttonHref: '/quality',
  },
  {
    id: 'trade-in',
    label: 'Trade-In',
    title: 'Upgrade & Save',
    description:
      'Ready for an upgrade? Trade in your current phone or laptop and get instant credit towards your next premium purchase.',
    icon: 'exchange',
    buttonText: 'Start Trade-In',
    buttonHref: '/trade-in',
  },
  {
    id: 'repairs',
    label: 'Services',
    title: 'Expert Repairs',
    description:
      'Fast, professional repairs using genuine parts. From screen replacements to battery swaps, we keep your tech running.',
    icon: 'tool',
    buttonText: 'Book Repair',
    buttonHref: '/repairs',
  },
]
