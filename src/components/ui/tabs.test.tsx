import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen } from "@tests/utils"
import { Tabs, TabsList, TabsTab, TabsPanel } from "./tabs"

describe("Tabs", () => {
  const Fixture = () => (
    <Tabs defaultValue='orders'>
      <TabsList>
        <TabsTab value='orders'>Orders</TabsTab>
        <TabsTab value='addresses'>Addresses</TabsTab>
      </TabsList>
      <TabsPanel value='orders'>Order history</TabsPanel>
      <TabsPanel value='addresses'>Saved addresses</TabsPanel>
    </Tabs>
  )

  test("wires up roles and marks exactly one tab selected", () => {
    render(<Fixture />)
    const tabs = screen.getAllByRole("tab")
    expect(tabs).toHaveLength(2)
    // Base UI owns the ARIA wiring and the roving tabindex here. That is the
    // whole reason this primitive replaces the hand-rolled tablist in
    // `particles/animated-tab-slider.tsx`, which reimplements all of it.
    const selected = tabs.filter(
      t => t.getAttribute("aria-selected") === "true",
    )
    expect(selected).toHaveLength(1)
    expect(selected[0]).toHaveTextContent("Orders")
  })

  test("shows the panel for the active tab", () => {
    render(<Fixture />)
    expect(screen.getByText("Order history")).toBeInTheDocument()
  })
})
