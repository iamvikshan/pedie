import { describe, expect, test } from "bun:test"
import {
  Drawer,
  DrawerTrigger,
  DrawerPopup,
  DrawerTitle,
  DrawerContent,
  DrawerMenu,
  DrawerMenuItem,
} from "./drawer"

/**
 * `typeof x === "function"` is the wrong test for "is this a component".
 * `React.memo`, `forwardRef` and Base UI's compound parts are all OBJECTS with a
 * `$$typeof` tag, so a perfectly valid export fails that check — `DrawerContent`
 * re-exports `DrawerPrimitive.Content` and is one of them. What we actually care
 * about is that the export still exists and is a legal element type after an
 * upstream overwrite.
 */
function isRenderable(value: unknown): boolean {
  return (
    typeof value === "function" || (typeof value === "object" && value !== null)
  )
}

describe("Drawer", () => {
  test("exposes the composition API including the menu subparts", () => {
    // This primitive is what replaces the hand-rolled `glass-drawer` imposter
    // and the bag drawer's ad-hoc sheet. It ships its own menu subtree, which is
    // what the bag's line-item actions need.
    for (const part of [
      Drawer,
      DrawerTrigger,
      DrawerPopup,
      DrawerTitle,
      DrawerContent,
      DrawerMenu,
      DrawerMenuItem,
    ]) {
      expect(isRenderable(part)).toBe(true)
    }
  })
})
