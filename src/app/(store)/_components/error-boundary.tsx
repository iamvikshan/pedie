"use client"

import type { ErrorInfo, ReactNode } from "react"
import { Component } from "react"
import { Button } from "@/components/ui/button"

type ErrorBoundaryProps = {
  children: ReactNode
  fallback?: ReactNode
}

type ErrorBoundaryState = {
  hasError: boolean
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo)
  }

  handleReset = () => {
    this.setState({ hasError: false })
  }

  override render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <div className='flex flex-col items-center justify-center gap-4 rounded-lg border border-border bg-muted p-8 text-center'>
          <h2 className='text-lg font-semibold text-foreground'>
            Something went wrong
          </h2>
          <p className='text-sm text-muted-foreground'>
            An unexpected error occurred. Please try again.
          </p>
          <Button onClick={this.handleReset} variant='default'>
            Try again
          </Button>
        </div>
      )
    }

    return this.props.children
  }
}
