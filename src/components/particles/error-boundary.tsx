"use client"

import type { ErrorInfo, ReactNode } from "react"
import { Component } from "react"
import { IconAlertTriangle, IconRefresh } from "@tabler/icons-react"
import { Button } from "@components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@components/ui/empty"

type ErrorBoundaryProps = {
  children: ReactNode
  fallback?: ReactNode
  /**
   * Clears the error when this changes. Without it a boundary that has caught
   * once stays broken for the rest of the session even after the cause is gone:
   * a shopper who picks a different offer keeps the same wall, because nothing
   * tells the boundary the world moved.
   *
   * A single value rather than an array, so a caller cannot hand it a fresh
   * `[]` every render. Anything compound belongs joined into one key.
   */
  resetKey?: unknown
  /** Named in the log line, so a report says WHICH surface fell over. */
  label?: string
}

type ErrorBoundaryState = {
  error: Error | null
  /** Snapshotted so `getDerivedStateFromProps` can spot a change. */
  key: unknown
}

/**
 * A blast wall around one region of the page.
 *
 * WHY IT EXISTS AT ALL: React unmounts the entire tree on an uncaught render
 * error. On a page whose sticky CTA is a portal on `document.body`, that leaves
 * a bar floating over a blank page — the portal survives because it is not in
 * the tree that died. That exact shape was reported from the PDP, which had no
 * boundary; the store homepage had them and degraded gracefully.
 *
 * So the rule is: any region driven by data the shopper can change — the offer
 * they picked, the variant, the bag — gets a boundary, and the page keeps the
 * parts that still work.
 *
 * `Empty` is the house shape for "there is nothing here", which is what a
 * failed region truthfully is. Reusing it means the failure looks like part of
 * the product rather than the framework leaking through.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { error: null, key: props.resetKey }
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error }
  }

  static getDerivedStateFromProps(
    props: ErrorBoundaryProps,
    state: ErrorBoundaryState,
  ): Partial<ErrorBoundaryState> | null {
    if (Object.is(props.resetKey, state.key)) return null
    // Something the region depends on moved, so any caught failure is stale.
    return { error: null, key: props.resetKey }
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error({
      boundary: this.props.label ?? "unnamed",
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
    })
  }

  handleReset = () => {
    this.setState({ error: null })
  }

  override render() {
    if (this.state.error === null) return this.props.children
    if (this.props.fallback !== undefined) return this.props.fallback

    return (
      // `alert` so the swap is announced. A screen-reader user who cannot see
      // the region vanish would otherwise be reading a page that silently lost
      // a limb.
      <Empty role='alert' className='rounded-2xl border border-border py-10'>
        <EmptyHeader>
          <EmptyMedia variant='icon'>
            <IconAlertTriangle className='size-6' aria-hidden='true' />
          </EmptyMedia>
          <EmptyTitle>This part didn&apos;t load</EmptyTitle>
          {/* No apology theatre and no cause: the shopper cannot act on a
              stack trace, and guessing at one would be the page narrating
              something it does not know. */}
          <EmptyDescription>The rest of the page still works.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            type='button'
            variant='outline'
            onClick={this.handleReset}
            className='gap-2'
          >
            <IconRefresh className='size-4' aria-hidden='true' />
            Try again
          </Button>
        </EmptyContent>
      </Empty>
    )
  }
}
