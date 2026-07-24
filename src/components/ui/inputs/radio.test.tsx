import { describe, expect, test } from "bun:test"
import { render } from "@tests/utils"
import { Radio } from "./radio"

describe("Radio primitive", () => {
  test("renders radio input with accessible state", () => {
    const { getByRole } = render(
      <Radio aria-label='Option 1' name='opt' value='1' />,
    )
    const radio = getByRole("radio")
    expect(radio).toBeDefined()
  })
})
