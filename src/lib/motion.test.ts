import { describe, expect, test } from "bun:test"
import {
  fadeInUp,
  fadeVariants,
  popoverVariants,
  accordionVariants,
  drawerSlideVariants,
  toastVariants,
  galleryStageVariants,
  tabSlideLeftVariants,
  tabSlideRightVariants,
  scaleFadeVariants,
  slideIn,
  springTransition,
  staggerContainer,
} from "./motion"

describe("motion library", () => {
  test("fadeInUp has hidden and visible keys with correct shape", () => {
    expect(fadeInUp.hidden).toEqual({ opacity: 0, y: 20 })
    expect(fadeInUp.visible).toEqual({ opacity: 1, y: 0 })
  })

  test("staggerContainer defines delayChildren in visible transition", () => {
    expect(staggerContainer.hidden).toEqual({})
    const visible = staggerContainer.visible as Record<string, unknown>
    expect(visible).toHaveProperty("transition")
    const transition = visible.transition as Record<string, unknown>
    expect(typeof transition.delayChildren).toBe("function")
  })

  test("fadeVariants defines opacity states", () => {
    expect(fadeVariants.hidden).toEqual({ opacity: 0 })
    expect(fadeVariants.visible).toEqual({ opacity: 1 })
    expect(fadeVariants.exit).toEqual({ opacity: 0 })
  })

  test("popoverVariants defines popover scale states", () => {
    expect(popoverVariants.hidden).toEqual({ opacity: 0, y: -10, scale: 0.95 })
    expect(popoverVariants.visible).toEqual({ opacity: 1, y: 0, scale: 1 })
  })

  test("accordionVariants defines height expansion states", () => {
    expect(accordionVariants.hidden).toEqual({ height: 0, opacity: 0 })
    expect(accordionVariants.visible).toEqual({ height: "auto", opacity: 1 })
  })

  test("drawerSlideVariants provides right, left, and bottom initial/animate/exit", () => {
    expect(drawerSlideVariants.right).toHaveProperty("initial")
    expect(drawerSlideVariants.left).toHaveProperty("initial")
    expect(drawerSlideVariants.bottom).toHaveProperty("initial")
  })

  test("toastVariants defines toast enter and exit states", () => {
    expect(toastVariants.hidden).toEqual({ opacity: 0, y: 20, scale: 0.95 })
  })

  test("galleryStageVariants defines gallery image transition states", () => {
    expect(galleryStageVariants.hidden).toEqual({ opacity: 0, scale: 0.98 })
  })

  test("tabSlideVariants define tab direction slides", () => {
    expect(tabSlideLeftVariants.hidden).toEqual({ opacity: 0, x: -20 })
    expect(tabSlideRightVariants.hidden).toEqual({ opacity: 0, x: 20 })
  })

  test("scaleFadeVariants defines scale fade image transition states", () => {
    expect(scaleFadeVariants.hidden).toEqual({ opacity: 0, scale: 1.05 })
  })

  test("slideIn has hidden and visible keys with x offset", () => {
    expect(slideIn.hidden).toEqual({ opacity: 0, x: -20 })
    expect(slideIn.visible).toEqual({ opacity: 1, x: 0 })
  })

  test("springTransition has type, damping, and stiffness", () => {
    expect(springTransition).toHaveProperty("type", "spring")
    expect(springTransition).toHaveProperty("damping", 25)
    expect(springTransition).toHaveProperty("stiffness", 300)
  })
})
