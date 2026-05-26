import { forwardRef, type InputHTMLAttributes } from 'react'

export interface RadioProps extends InputHTMLAttributes<HTMLInputElement> {
  containerClassName?: string
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(
  ({ children, className = '', containerClassName = '', ...props }, ref) => {
    return (
      <label
        className={`relative flex cursor-pointer items-center justify-center ${containerClassName}`}
      >
        <input type='radio' className='peer sr-only' ref={ref} {...props} />
        {children ? (
          children
        ) : (
          <div
            className={`flex h-5 w-5 items-center justify-center rounded-full border-2 border-border bg-surface transition-all peer-checked:border-primary peer-checked:[&>div]:scale-100 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/20 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 ${className}`}
          >
            <div className='h-2.5 w-2.5 scale-0 rounded-full bg-primary transition-transform duration-200' />
          </div>
        )}
      </label>
    )
  }
)

Radio.displayName = 'Radio'
