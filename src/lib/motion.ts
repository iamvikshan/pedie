// Shared Framer Motion animation variants for the Pedie design system

import { type Variants, type Transition, stagger } from "motion/react"

// Standard spring transition used across overlays/panels
export const springTransition: Transition = {
  type: "spring",
  damping: 25,
  stiffness: 300,
}

export const easeTransition: Transition = {
  duration: 0.25,
  ease: [0.16, 1, 0.3, 1] as const,
}

export const fadeTransition: Transition = {
  duration: 0.2,
}

// Fade in from below - used for whileInView scroll reveals and item reveals
export const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
}

// Stagger container for lists of animated children
export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: stagger(0.1),
    },
  },
}

// Slide in from side
export const slideIn: Variants = {
  hidden: { opacity: 0, x: -20 },
  visible: { opacity: 1, x: 0 },
}

// Simple Opacity Fade (Overlays, Backdrops)
export const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 },
}

// Popover / Glass Popout Scale Fade
export const popoverVariants: Variants = {
  hidden: { opacity: 0, y: -10, scale: 0.95 },
  visible: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -10, scale: 0.95 },
}

// Accordion Expand/Collapse (FilterSection, MobileDrawer)
export const accordionVariants: Variants = {
  hidden: { height: 0, opacity: 0 },
  visible: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
}

export const accordionTransition: Transition = {
  duration: 0.25,
  ease: "easeInOut" as const,
}

// Drawer Panel Slide Directions (GlassDrawer)
export const drawerSlideVariants = {
  right: { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } },
  left: { initial: { x: "-100%" }, animate: { x: 0 }, exit: { x: "-100%" } },
  bottom: { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } },
} as const

// Toast Items (Toaster)
export const toastVariants: Variants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, scale: 0.95, transition: { duration: 0.2 } },
}

// Gallery Stage Fade/Scale (ImageGallery)
export const galleryStageVariants: Variants = {
  hidden: { opacity: 0, scale: 0.98 },
  visible: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 1.02 },
}

// Tab Slide Directions (AuthPortal)
export const tabSlideLeftVariants: Variants = {
  hidden: { opacity: 0, x: -20 },
  visible: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 20 },
}

export const tabSlideRightVariants: Variants = {
  hidden: { opacity: 0, x: 20 },
  visible: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -20 },
}

// Cinematic Image Scale Fade (AuthPortal)
export const scaleFadeVariants: Variants = {
  hidden: { opacity: 0, scale: 1.05 },
  visible: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 1.05 },
}
