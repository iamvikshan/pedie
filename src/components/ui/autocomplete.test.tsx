import { describe, expect, test } from "bun:test"
import React from "react"
import { fireEvent, render, screen } from "@tests/utils"
import {
  Autocomplete,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompletePopup,
} from "./autocomplete"

type Row = { id: string; name: string }

const ROWS: Row[] = [
  { id: "1", name: "iPhone 15 Pro Max" },
  { id: "2", name: "Galaxy S24 Ultra" },
]

describe("Autocomplete", () => {
  test("renders an input wired as a combobox", () => {
    render(
      <Autocomplete items={ROWS} value='' onValueChange={() => undefined}>
        <AutocompleteInput aria-label='Search devices' />
      </Autocomplete>,
    )
    // The ARIA wiring is the whole reason this primitive earns its place:
    // `aria-autocomplete`/`aria-expanded`/`aria-controls`/`aria-activedescendant`
    // are kept in sync by Base UI, not by a call site that has to remember to.
    const input = screen.getByLabelText("Search devices")
    expect(input).toBeInTheDocument()
    expect(input.getAttribute("role")).toBe("combobox")
  })

  /**
   * `filter={null}` is load-bearing for server-side search.
   *
   * Base UI filters the supplied items against the input value by default. When
   * the SERVER has already done the matching, that second pass re-filters the
   * results by their visible label and silently drops any row the query only
   * reached through a synonym, a spec or a fuzzy match — the user types a thing
   * the backend understood, and sees nothing.
   */
  test("with filter={null} it shows server results the label does not match", () => {
    render(
      <Autocomplete
        items={ROWS}
        value='zzzz'
        onValueChange={() => undefined}
        filter={null}
        open
      >
        <AutocompleteInput aria-label='Search devices' />
        <AutocompletePopup>
          <AutocompleteList>
            {(row: Row) => (
              <AutocompleteItem key={row.id} value={row}>
                {row.name}
              </AutocompleteItem>
            )}
          </AutocompleteList>
        </AutocompletePopup>
      </Autocomplete>,
    )

    // "zzzz" matches neither label, so default filtering would render an empty
    // list. Both rows must survive.
    expect(screen.getByText("iPhone 15 Pro Max")).toBeInTheDocument()
    expect(screen.getByText("Galaxy S24 Ultra")).toBeInTheDocument()
  })

  /**
   * `itemToStringValue` is REQUIRED whenever `items` are objects.
   *
   * `AutocompleteRoot` hard-codes `fillInputOnItemPress`, so pressing an item
   * writes it back into the input via `stringifyAsLabel`. That helper looks for
   * a `label` or `value` key and, finding neither, falls through to
   * `JSON.stringify`. Our rows are domain records — `{ id, image, name, slug }`
   * — so the default fills the input with a JSON blob, which then round-trips
   * through `onValueChange` into the caller's query state.
   *
   * Both directions are asserted, because the failure is silent: it type-checks,
   * renders correctly, and only shows itself after a click.
   */
  test("without itemToStringValue an object item serialises into the input", () => {
    render(
      <Autocomplete items={ROWS} filter={null} open>
        <AutocompleteInput aria-label='Search devices' />
        <AutocompletePopup>
          <AutocompleteList>
            {(row: Row) => (
              <AutocompleteItem key={row.id} value={row}>
                {row.name}
              </AutocompleteItem>
            )}
          </AutocompleteList>
        </AutocompletePopup>
      </Autocomplete>,
    )

    fireEvent.click(screen.getByText("iPhone 15 Pro Max"))

    const input = screen.getByLabelText("Search devices") as HTMLInputElement
    expect(input.value).toContain("{")
  })

  test("with itemToStringValue the input takes the mapped label", () => {
    render(
      <Autocomplete
        items={ROWS}
        filter={null}
        itemToStringValue={(row: Row) => row.name}
        open
      >
        <AutocompleteInput aria-label='Search devices' />
        <AutocompletePopup>
          <AutocompleteList>
            {(row: Row) => (
              <AutocompleteItem key={row.id} value={row}>
                {row.name}
              </AutocompleteItem>
            )}
          </AutocompleteList>
        </AutocompletePopup>
      </Autocomplete>,
    )

    fireEvent.click(screen.getByText("iPhone 15 Pro Max"))

    const input = screen.getByLabelText("Search devices") as HTMLInputElement
    expect(input.value).toBe("iPhone 15 Pro Max")
    expect(input.value).not.toContain("{")
  })
})
