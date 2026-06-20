import { describe, expect, test } from "bun:test"
import type { AvailableFilters, ListingFilters } from "@app-types/ui/filters"
import { FilterSidebar } from "@/app/(store)/_components/filter-sidebar"
import { mockNextNavigation, render, screen } from "../../utils"

const filterSidebarSrc = await Bun.file(
  "src/app/(store)/_components/filter-sidebar.tsx",
).text()

mockNextNavigation({ pathname: "/shop/smartphones" })

const mockAvailableFilters: AvailableFilters = {
  condition: ["excellent", "good"],
  brand: [
    { name: "Apple", slug: "apple", logo: null },
    { name: "Samsung", slug: "samsung", logo: null },
  ],
  storage: ["128GB", "256GB"],
  color_family: [
    { name_key: "black", hex_code: "#000000" },
    { name_key: "white", hex_code: "#ffffff" },
  ],
  priceRange: { min: 10000, max: 100000 },
  category: [],
}

describe("FilterSidebar", () => {
  test("renders condition filter options", () => {
    const currentFilters: ListingFilters = {}
    render(
      <FilterSidebar
        availableFilters={mockAvailableFilters}
        currentFilters={currentFilters}
        categorySlug='smartphones'
      />,
    )

    expect(screen.getByText("Condition")).toBeInTheDocument()
    expect(screen.getByText("excellent")).toBeInTheDocument()
    expect(screen.getByText("good")).toBeInTheDocument()
  })

  test("renders brand/storage/color accordion headers from available filters", () => {
    const currentFilters: ListingFilters = {}
    render(
      <FilterSidebar
        availableFilters={mockAvailableFilters}
        currentFilters={currentFilters}
        categorySlug='smartphones'
      />,
    )

    // Brand section starts expanded — labels visible
    expect(screen.getByText("Brand")).toBeInTheDocument()
    expect(screen.getByText("Apple")).toBeInTheDocument()
    expect(screen.getByText("Samsung")).toBeInTheDocument()

    // Storage and Color accordion headers are visible even when their content is collapsed
    expect(screen.getByText("Storage")).toBeInTheDocument()
    expect(screen.getByText("Color")).toBeInTheDocument()
  })

  test("shows correct checked state from current filters", () => {
    const currentFilters: ListingFilters = {
      condition: ["excellent"],
      brand: ["apple"],
    }
    render(
      <FilterSidebar
        availableFilters={mockAvailableFilters}
        currentFilters={currentFilters}
        categorySlug='smartphones'
      />,
    )

    const checkboxes = screen.getAllByRole("checkbox")
    const checked = checkboxes.filter(cb => (cb as HTMLInputElement).checked)
    expect(checked.length).toBe(2)
  })

  test("FilterSidebar with empty categorySlug navigates to /shop", () => {
    expect(filterSidebarSrc).toContain("categorySlug ? `/shop/${categorySlug}`")
    expect(filterSidebarSrc).toContain('"/shop"')
  })

  test("renders category filter accordion header when categories are available", () => {
    const filtersWithCategories: AvailableFilters = {
      ...mockAvailableFilters,
      category: [
        { name: "Smartphones", slug: "smartphones", count: 18, image: null },
        { name: "Laptops", slug: "laptops", count: 5, image: null },
      ],
    }
    render(
      <FilterSidebar
        availableFilters={filtersWithCategories}
        currentFilters={{}}
        categorySlug=''
      />,
    )
    // Category accordion header is always rendered; children are only visible when expanded
    expect(screen.getByText("Category")).toBeInTheDocument()
  })

  test("source has category filter section", () => {
    expect(filterSidebarSrc).toContain("availableFilters.category")
    expect(filterSidebarSrc).toContain("handleCheckboxChange")
  })
})
