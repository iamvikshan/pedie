import { forwardRef, type InputHTMLAttributes } from 'react'
import { TbCheck } from 'react-icons/tb'

// Omit 'type' to strictly enforce this as a radio button
interface SwatchProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  hex: string
}

export const Swatch = forwardRef<HTMLInputElement, SwatchProps>(
  ({ hex, className = '', ...props }, ref) => {
    const isLightColor = [
      '#ffffff',
      '#f5e6d3',
      '#f3e5ab',
      '#f4c430',
      '#d1d1d1',
    ].includes(hex.toLowerCase())
    return (
      <label
        className={`relative flex cursor-pointer items-center justify-center ${className}`}
      >
        <input type='radio' className='peer sr-only' ref={ref} {...props} />
        {/* Notice the [&_svg] modifiers here: they target the child icon! */}
        <div className='relative flex h-8 w-8 items-center justify-center rounded-full transition-all hover:scale-105 peer-checked:scale-110 peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-2 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/20 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 peer-checked:[&_svg]:opacity-100 peer-checked:[&_svg]:scale-100'>
          <span
            className={`flex h-full w-full items-center justify-center rounded-full border shadow-sm ${
              isLightColor ? 'border-border' : 'border-black/10'
            }`}
            style={{ backgroundColor: hex }}
          >
            <TbCheck
              className={`h-4 w-4 opacity-0 scale-50 transition-all duration-200 ${
                isLightColor ? 'text-ink' : 'text-white'
              }`}
              strokeWidth={3}
            />
          </span>
        </div>
      </label>
    )
  }
)

Swatch.displayName = 'Swatch'
