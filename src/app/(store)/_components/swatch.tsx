import { forwardRef, useMemo, type InputHTMLAttributes } from "react"
import { TbCheck } from "react-icons/tb"
import { Radio } from "@components/ui/inputs/radio"

// Omit 'type' to strictly enforce this as a radio button
type SwatchProps = {
  hex: string
  isLight?: boolean
} & Omit<InputHTMLAttributes<HTMLInputElement>, "type">

export const Swatch = forwardRef<HTMLInputElement, SwatchProps>(
  ({ hex, isLight = false, className = "", ...props }, ref) => {
    const swatchStyle = useMemo(() => ({ backgroundColor: hex }), [hex])
    return (
      <Radio ref={ref} containerClassName={className} {...props}>
        <div className='relative flex h-8 w-8 items-center justify-center rounded-full transition-all hover:scale-105 peer-checked:scale-110 peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-2 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/20 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 peer-checked:[&_svg]:opacity-100 peer-checked:[&_svg]:scale-100'>
          <span
            className={`flex h-full w-full items-center justify-center rounded-full border shadow-sm ${
              isLight ? "border-border" : "border-black/10"
            }`}
            style={swatchStyle}
          >
            <TbCheck
              className={`h-4 w-4 opacity-0 scale-50 transition-all duration-200 ${
                isLight ? "text-ink" : "text-on-primary"
              }`}
              strokeWidth={3}
            />
          </span>
        </div>
      </Radio>
    )
  },
)

Swatch.displayName = "Swatch"
