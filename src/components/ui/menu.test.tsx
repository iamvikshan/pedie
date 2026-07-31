import { describe, expect, test } from "bun:test"
import {
  Menu,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "./menu"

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

describe("Menu", () => {
  test("exposes both the Base UI names and the DropdownMenu aliases", () => {
    // `user-anchor.tsx` hand-rolls a dropdown today and is scheduled to move
    // onto these; it will import the DropdownMenu* aliases, so both surfaces
    // have to keep existing.
    for (const part of [
      Menu,
      MenuTrigger,
      MenuPopup,
      MenuItem,
      DropdownMenu,
      DropdownMenuTrigger,
      DropdownMenuContent,
      DropdownMenuItem,
    ]) {
      expect(isRenderable(part)).toBe(true)
    }
  })
})
