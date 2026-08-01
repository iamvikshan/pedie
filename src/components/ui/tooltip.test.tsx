import { describe, expect, test } from "bun:test"
import {
  Tooltip,
  TooltipTrigger,
  TooltipPopup,
  TooltipContent,
} from "./tooltip"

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

describe("Tooltip", () => {
  test("exposes the composition API including the shadcn-compatible alias", () => {
    // `TooltipContent` is the compatibility alias for `TooltipPopup`. Our call
    // sites (and copied particles) use the shadcn names, so losing the alias in
    // an overwrite would break them while the primitive itself still worked.
    for (const part of [
      Tooltip,
      TooltipTrigger,
      TooltipPopup,
      TooltipContent,
    ]) {
      expect(isRenderable(part)).toBe(true)
    }
  })
})
