import { describe, expect, mock, test } from "bun:test"
import { useState } from "react"
import { fireEvent, render, screen } from "@tests/utils"
import { ErrorBoundary } from "./error-boundary"

/** React logs caught errors itself; silence keeps the run readable. */
function quietly(fn: () => void) {
  const real = console.error
  console.error = mock(() => {})
  try {
    fn()
  } finally {
    console.error = real
  }
}

function Boom({ throws }: { throws: boolean }) {
  if (throws) throw new Error("kaboom")
  return <p>the goods</p>
}

describe("ErrorBoundary", () => {
  test("renders its children when nothing is wrong", () => {
    render(
      <ErrorBoundary>
        <Boom throws={false} />
      </ErrorBoundary>,
    )
    expect(screen.getByText("the goods")).toBeInTheDocument()
  })

  /**
   * The reason this exists. Without it React unmounts the whole tree, and on a
   * page whose sticky CTA is a portal that leaves a bar floating over nothing.
   */
  test("contains a throw instead of taking the page with it", () => {
    quietly(() => {
      render(
        <div>
          <p>still here</p>
          <ErrorBoundary>
            <Boom throws />
          </ErrorBoundary>
        </div>,
      )
    })
    expect(screen.getByText("still here")).toBeInTheDocument()
    expect(screen.queryByText("the goods")).toBeNull()
  })

  /** Announced, because a region silently vanishing is invisible twice over. */
  test("the fallback is announced", () => {
    quietly(() => {
      render(
        <ErrorBoundary>
          <Boom throws />
        </ErrorBoundary>,
      )
    })
    expect(screen.getByRole("alert")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /try again/i }),
    ).toBeInTheDocument()
  })

  /**
   * Says what happened and what still works. It does NOT show the message or a
   * stack: a shopper cannot act on either, and printing one is the page telling
   * a story about a failure it does not understand.
   */
  test("the fallback leaks nothing about the cause", () => {
    const { container } = render(<></>)
    quietly(() => {
      render(
        <ErrorBoundary>
          <Boom throws />
        </ErrorBoundary>,
      )
    })
    expect(container.textContent).not.toContain("kaboom")
    expect(screen.queryByText(/kaboom/)).toBeNull()
  })

  test("a caller can supply its own fallback", () => {
    quietly(() => {
      render(
        <ErrorBoundary fallback={<p>bespoke</p>}>
          <Boom throws />
        </ErrorBoundary>,
      )
    })
    expect(screen.getByText("bespoke")).toBeInTheDocument()
  })

  /**
   * A boundary that has caught once must not stay broken for the rest of the
   * session. Without this, a shopper who picks a different offer keeps the same
   * wall, because nothing tells the boundary the world moved.
   */
  test("clears itself when a reset key changes", () => {
    function Harness() {
      const [sku, setSku] = useState("a")
      return (
        <>
          <button
            type='button'
            onClick={() => {
              setSku("b")
            }}
          >
            next offer
          </button>
          <ErrorBoundary resetKey={sku}>
            <Boom throws={sku === "a"} />
          </ErrorBoundary>
        </>
      )
    }

    quietly(() => {
      render(<Harness />)
    })
    expect(screen.getByRole("alert")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /next offer/i }))

    expect(screen.queryByRole("alert")).toBeNull()
    expect(screen.getByText("the goods")).toBeInTheDocument()
  })

  /** An unchanged key must not clear it, or the wall would flicker forever. */
  test("stays down while its reset key holds still", () => {
    function Harness() {
      const [, bump] = useState(0)
      return (
        <>
          <button
            type='button'
            onClick={() => {
              bump(n => n + 1)
            }}
          >
            rerender
          </button>
          <ErrorBoundary resetKey='same'>
            <Boom throws />
          </ErrorBoundary>
        </>
      )
    }

    quietly(() => {
      render(<Harness />)
      fireEvent.click(screen.getByRole("button", { name: /rerender/i }))
    })
    expect(screen.getByRole("alert")).toBeInTheDocument()
  })

  test("names the surface in the log so a report says which one fell over", () => {
    const spy = mock((..._args: unknown[]) => {})
    const real = console.error
    console.error = spy
    try {
      render(
        <ErrorBoundary label='pdp:configurator'>
          <Boom throws />
        </ErrorBoundary>,
      )
    } finally {
      console.error = real
    }

    const logged = spy.mock.calls.flat()
    expect(
      logged.some(
        arg =>
          typeof arg === "object" &&
          arg !== null &&
          (arg as { boundary?: string }).boundary === "pdp:configurator",
      ),
    ).toBe(true)
  })
})
