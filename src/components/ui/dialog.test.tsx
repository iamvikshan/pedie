import { describe, expect, test } from "bun:test"
import {
  Dialog,
  DialogTrigger,
  DialogPopup,
  DialogTitle,
  DialogContent,
  DialogOverlay,
} from "./dialog"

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

describe("Dialog", () => {
  test("exposes the composition API including the shadcn-compatible aliases", () => {
    // Base UI names the parts Popup/Backdrop; shadcn call sites say
    // Content/Overlay. Both names ship, and our code uses the latter — an
    // overwrite that dropped the aliases would break every dialog at once while
    // the primitive still looked healthy.
    for (const part of [
      Dialog,
      DialogTrigger,
      DialogPopup,
      DialogTitle,
      DialogContent,
      DialogOverlay,
    ]) {
      expect(isRenderable(part)).toBe(true)
    }
  })
})
