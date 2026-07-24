import { describe, expect, mock, test } from "bun:test"
import { fireEvent, render } from "@tests/utils"
import { SearchField } from "./search-field"

describe("SearchField primitive", () => {
  test("renders a searchbox with a leading search affordance", () => {
    const { getByRole } = render(
      <SearchField type='search' aria-label='Search' placeholder='Search…' />,
    )
    expect(getByRole("searchbox")).toBeDefined()
  })

  test("shows the clear button only when there is a value and fires onClear", () => {
    const onClear = mock(() => {})
    const { getByRole, queryByRole, rerender } = render(
      <SearchField
        type='search'
        aria-label='Search'
        value=''
        onChange={() => {}}
        onClear={onClear}
      />,
    )
    expect(queryByRole("button", { name: /clear/i })).toBeNull()

    rerender(
      <SearchField
        type='search'
        aria-label='Search'
        value='iphone'
        onChange={() => {}}
        onClear={onClear}
      />,
    )
    fireEvent.click(getByRole("button", { name: /clear/i }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  test("swaps the search icon for a spinner while loading", () => {
    const { container } = render(
      <SearchField type='search' aria-label='Search' isLoading />,
    )
    expect(container.querySelector(".animate-spin")).not.toBeNull()
  })
})
