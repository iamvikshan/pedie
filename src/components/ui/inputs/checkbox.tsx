import { forwardRef, type InputHTMLAttributes } from 'react'
import { TbCheck } from 'react-icons/tb'

export const Checkbox = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(({ className = '', ...props }, ref) => {
  return (
    <label
      className={`relative flex cursor-pointer items-center justify-center ${className}`}
    >
      <input type='checkbox' className='peer sr-only' ref={ref} {...props} />
      <div className='flex h-5 w-5 items-center justify-center rounded-[4px] border-2 border-border bg-surface transition-all peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/20 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 peer-checked:[&_svg]:opacity-100 peer-checked:[&_svg]:scale-100'>
        <TbCheck
          className='h-3.5 w-3.5 opacity-0 scale-50 text-white transition-all duration-200'
          strokeWidth={3}
        />
      </div>
    </label>
  )
})

Checkbox.displayName = 'Checkbox'
