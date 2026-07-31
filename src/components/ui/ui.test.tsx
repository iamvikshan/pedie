import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen } from "@tests/utils"
import { Alert } from "@components/ui/alert"
import { Spinner } from "@/app/_account/account/_components/spinner"
import { EmptyState } from "@components/ui/empty-state"
import { GoogleIcon } from "@/app/(auth)/auth/_components/google-icon"
import { StepIndicator } from "@components/ui/step-indicator"

// ---------------------------------------------------------------------------
// Alert
// ---------------------------------------------------------------------------
describe("Alert", () => {
  test("renders without crashing", () => {
    render(<Alert variant='info'>Hello</Alert>)
    expect(screen.getByText("Hello")).toBeInTheDocument()
  })

  test('has role="alert"', () => {
    render(<Alert variant='error'>Oops</Alert>)
    expect(screen.getByRole("alert")).toBeInTheDocument()
  })

  // These four used to be four tests pinning exact opacities (`bg-success/15`,
  // `text-success`). Adopting coss's Alert broke all four without a single real
  // regression: the tints moved to /4 with a /32 border, and the tone colour
  // moved onto the ICON (`[&>svg]:text-destructive`) so body copy keeps
  // `foreground` and stays readable. Pinning the opacity tested coss's taste,
  // not our contract. What matters is that each tone is distinct and reaches for
  // its own colour family — assert that, and let upstream restyle freely.
  test("each tone is visually distinct and uses its own colour family", () => {
    const tones = {
      success: "success",
      warning: "warning",
      info: "info",
      // `error` is coss's name for the destructive tone.
      error: "destructive",
    } as const

    const seen = new Set<string>()
    for (const [tone, family] of Object.entries(tones)) {
      const { unmount } = render(
        <Alert variant={tone as keyof typeof tones}>Message</Alert>,
      )
      const cls = screen.getByRole("alert").className
      expect(cls).toContain(`bg-${family}/`)
      expect(cls).toContain(`border-${family}/`)
      seen.add(cls)
      unmount()
    }
    expect(seen.size).toBe(Object.keys(tones).length)
  })

  test("passes through className prop", () => {
    render(
      <Alert variant='info' className='my-alert'>
        Note
      </Alert>,
    )
    expect(screen.getByRole("alert").className).toContain("my-alert")
  })

  test("passes through DOM attributes", () => {
    render(
      <Alert variant='info' id='my-alert' data-category='system'>
        Info
      </Alert>,
    )
    const el = screen.getByRole("alert")
    expect(el.id).toBe("my-alert")
    expect(el.getAttribute("data-category")).toBe("system")
  })
})

// ---------------------------------------------------------------------------
// Spinner
// ---------------------------------------------------------------------------
describe("Spinner", () => {
  test("renders without crashing", () => {
    render(<Spinner />)
    expect(screen.getByRole("status")).toBeInTheDocument()
  })

  test('has role="status"', () => {
    render(<Spinner />)
    expect(screen.getByRole("status")).toBeInTheDocument()
  })

  test("contains visually hidden loading text", () => {
    render(<Spinner />)
    expect(screen.getByText("Loading")).toBeInTheDocument()
  })

  test("applies default md size classes", () => {
    render(<Spinner />)
    const svg = screen.getByRole("status").querySelector("svg")
    expect(svg?.getAttribute("class")).toContain("h-5")
    expect(svg?.getAttribute("class")).toContain("w-5")
  })

  test("applies sm size classes", () => {
    render(<Spinner size='sm' />)
    const svg = screen.getByRole("status").querySelector("svg")
    expect(svg?.getAttribute("class")).toContain("h-4")
    expect(svg?.getAttribute("class")).toContain("w-4")
  })

  test("applies lg size classes", () => {
    render(<Spinner size='lg' />)
    const svg = screen.getByRole("status").querySelector("svg")
    expect(svg?.getAttribute("class")).toContain("h-8")
    expect(svg?.getAttribute("class")).toContain("w-8")
  })

  test("passes through className prop", () => {
    render(<Spinner className='text-red-500' />)
    const el = screen.getByRole("status")
    expect(el.className).toContain("text-red-500")
  })

  test("passes through DOM attributes", () => {
    render(<Spinner id='loader' aria-label='Loading data' />)
    const el = screen.getByRole("status")
    expect(el.id).toBe("loader")
    expect(el.getAttribute("aria-label")).toBe("Loading data")
  })
})

const MockIcon = ({ className }: { className?: string }) => (
  <svg data-testid='mock-icon' className={className} />
)

// ---------------------------------------------------------------------------
// EmptyState
// ---------------------------------------------------------------------------
describe("EmptyState", () => {
  test("renders without crashing", () => {
    render(<EmptyState icon={MockIcon} title='No items' />)
    expect(screen.getByText("No items")).toBeInTheDocument()
  })

  test("renders the icon", () => {
    render(<EmptyState icon={MockIcon} title='No items' />)
    expect(screen.getByTestId("mock-icon")).toBeInTheDocument()
  })

  test("renders title", () => {
    render(<EmptyState icon={MockIcon} title='Nothing here' />)
    expect(screen.getByText("Nothing here").tagName).toBe("H3")
  })

  test("renders description when provided", () => {
    render(
      <EmptyState
        icon={MockIcon}
        title='Empty'
        description='Try adding something'
      />,
    )
    expect(screen.getByText("Try adding something")).toBeInTheDocument()
  })

  test("does not render description when not provided", () => {
    const { container } = render(<EmptyState icon={MockIcon} title='Empty' />)
    expect(container.querySelector("p")).toBeNull()
  })

  test("renders children", () => {
    render(
      <EmptyState icon={MockIcon} title='Empty'>
        <button>Add item</button>
      </EmptyState>,
    )
    expect(screen.getByText("Add item")).toBeInTheDocument()
  })

  test("passes through className prop", () => {
    const { container } = render(
      <EmptyState icon={MockIcon} title='Empty' className='my-empty' />,
    )
    expect(container.firstElementChild?.className).toContain("my-empty")
  })

  test("passes through DOM attributes", () => {
    render(
      <EmptyState
        icon={MockIcon}
        title='Empty'
        data-testid='empty'
        id='empty-state'
      />,
    )
    const el = screen.getByTestId("empty")
    expect(el.id).toBe("empty-state")
  })
})

// ---------------------------------------------------------------------------
// GoogleIcon
// ---------------------------------------------------------------------------
describe("GoogleIcon", () => {
  test("renders with aria-hidden", () => {
    const { container } = render(<GoogleIcon />)
    const svg = container.querySelector("svg")
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute("aria-hidden")).toBe("true")
  })

  test("applies className prop", () => {
    const { container } = render(<GoogleIcon className='w-6 h-6' />)
    const svg = container.querySelector("svg")
    expect(svg?.getAttribute("class")).toContain("w-6")
  })

  test("renders four colored paths", () => {
    const { container } = render(<GoogleIcon />)
    const paths = container.querySelectorAll("path")
    expect(paths.length).toBe(4)
  })
})

const steps = [
  { key: "a", label: "Step A" },
  { key: "b", label: "Step B" },
  { key: "c", label: "Step C" },
]

// ---------------------------------------------------------------------------
// StepIndicator
// ---------------------------------------------------------------------------
describe("StepIndicator", () => {
  test("renders all step labels", () => {
    render(<StepIndicator steps={steps} currentIndex={0} />)
    expect(screen.getByText("Step A")).toBeInTheDocument()
    expect(screen.getByText("Step B")).toBeInTheDocument()
    expect(screen.getByText("Step C")).toBeInTheDocument()
  })

  test("marks completed steps with check icon", () => {
    const { container } = render(
      <StepIndicator steps={steps} currentIndex={2} />,
    )
    // Steps 0 and 1 are completed (index < currentIndex), should have IconCheck svg
    // The check icons have aria-hidden
    const circles = container.querySelectorAll(".rounded-full")
    // First two should have SVG (check), third should have number "3"
    expect(circles[0]?.querySelector("svg")).not.toBeNull()
    expect(circles[1]?.querySelector("svg")).not.toBeNull()
    expect(circles[2]?.textContent).toBe("3")
  })

  test("marks future steps as muted", () => {
    const { container } = render(
      <StepIndicator steps={steps} currentIndex={0} />,
    )
    const circles = container.querySelectorAll(".rounded-full")
    // Step 0 is current (green), steps 1 and 2 are future (muted)
    expect(circles[0]?.className).toContain("bg-primary")
    expect(circles[1]?.className).toContain("bg-border")
    expect(circles[2]?.className).toContain("bg-border")
  })

  test("current step shows number not check", () => {
    render(<StepIndicator steps={steps} currentIndex={1} />)
    const circles = document.querySelectorAll(".rounded-full")
    // Current step (index 1) shows number "2"
    expect(circles[1]?.textContent).toBe("2")
  })

  test("applies className prop", () => {
    const { container } = render(
      <StepIndicator steps={steps} currentIndex={0} className='my-indicator' />,
    )
    expect(container.firstElementChild?.className).toContain("my-indicator")
  })
})
