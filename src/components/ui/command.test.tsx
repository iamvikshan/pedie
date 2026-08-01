import { describe, expect, test } from "bun:test"
import * as Command from "./command"

/**
 * NO CONSUMER YET. This primitive was installed ahead of a ⌘K palette, so there
 * is no composition to assert against — what this file gates is that the module
 * still exports the parts such a palette will reach for, and that importing it
 * does not throw. When the palette lands, this should be replaced by tests of
 * its actual behaviour.
 */
describe("Command", () => {
  test("exposes the parts a command palette composes", () => {
    for (const part of [
      "Command",
      "CommandInput",
      "CommandList",
      "CommandItem",
      "CommandEmpty",
    ]) {
      expect(part in Command).toBe(true)
    }
  })
})
