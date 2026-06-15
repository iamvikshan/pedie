import * as React from 'react'
import { useEffect, useRef } from 'react'

export type LogStatus = 'info' | 'success' | 'warning' | 'error'

export type TerminalLog = {
  id: string
  timestamp: number
  stage: string
  status: LogStatus
  message: string
  metadata?: string | undefined
}

export type TelemetryTerminalProps = {
  logs: TerminalLog[]
  isProcessing?: boolean
  className?: string
}

const statusColors: Record<LogStatus, string> = {
  info: 'text-info',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
}

export function TelemetryTerminal({
  logs,
  isProcessing = false,
  className = '',
}: TelemetryTerminalProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl border border-border/20 bg-[#0f1117] shadow-inner ${className || ''}`}
    >
      {/* Terminal Header */}
      <div className='flex items-center justify-between border-b border-border/10 px-4 py-3'>
        {/* Window controls */}
        <div className='flex items-center gap-1.5'>
          <div className='h-3 w-3 rounded-full bg-[#ef4444]/30 border border-[#ef4444]/50' />
          <div className='h-3 w-3 rounded-full bg-[#eab308]/30 border border-[#eab308]/50' />
          <div className='h-3 w-3 rounded-full bg-[#22c55e]/30 border border-[#22c55e]/50' />
        </div>

        {/* Stream title */}
        <div className='flex items-center gap-2'>
          {isProcessing && (
            <span className='relative flex h-1.5 w-1.5'>
              <span className='animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22c55e] opacity-75' />
              <span className='relative inline-flex rounded-full h-1.5 w-1.5 bg-[#22c55e]' />
            </span>
          )}
          <span className='font-mono text-[10px] text-ink-muted tracking-wider'>
            SYSTEM.TELEMETRY_STREAM
          </span>
        </div>

        {/* Placeholder for symmetry */}
        <div className='w-[42px]' />
      </div>

      {/* Log Body Container */}
      <div className='custom-scrollbar flex-1 overflow-y-auto p-4 font-mono text-xs'>
        {logs.length === 0 ? (
          <div className='text-ink-muted/50 italic'>
            Awaiting telemetry stream...
          </div>
        ) : (
          logs.map(log => (
            <div key={log.id} className='mb-2 flex flex-col gap-1'>
              <div className='flex items-start gap-2'>
                <span className='text-ink-muted/40 shrink-0'>
                  [
                  {(() => {
                    const parts = new Date(log.timestamp)
                      .toISOString()
                      .split('T')
                    const timePart = parts[1] ?? ''
                    return timePart.slice(0, 12)
                  })()}
                  ]
                </span>
                <span
                  className={`font-bold shrink-0 ${statusColors[log.status]}`}
                >
                  [{log.stage}]
                </span>
                <span className='text-surface/90 break-words'>
                  {log.message}
                </span>
              </div>
              {log.metadata && (
                <pre className='mt-1 ml-6 overflow-x-auto whitespace-pre-wrap rounded bg-black/40 p-2 text-[10px] text-ink-muted border border-border/10 custom-scrollbar'>
                  {log.metadata}
                </pre>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
