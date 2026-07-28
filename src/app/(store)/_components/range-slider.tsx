"use client"

import { useState, useMemo, useCallback } from "react"
import { Input } from "@/components/ui/input"

type RangeSliderProps = {
  min: number
  max: number
  value: [number, number]
  onValueCommit: (value: [number, number]) => void
}

export function RangeSlider({
  min,
  max,
  value,
  onValueCommit,
}: RangeSliderProps) {
  // 1. Text Input State (Strings, to allow easy backspacing/typing)
  const [localMin, setLocalMin] = useState(value[0].toString())
  const [localMax, setLocalMax] = useState(value[1].toString())

  // 2. Visual Slider State (Numbers)
  const [sliderMin, setSliderMin] = useState(value[0])
  const [sliderMax, setSliderMax] = useState(value[1])

  // 3. Derived State tracking to sync external prop changes safely without useEffect
  const [prevValue, setPrevValue] = useState(value)
  if (value[0] !== prevValue[0] || value[1] !== prevValue[1]) {
    setPrevValue(value)
    setLocalMin(value[0].toString())
    setLocalMax(value[1].toString())
    setSliderMin(value[0])
    setSliderMax(value[1])
  }

  // --- HANDLERS FOR TYPING IN THE BOXES ---
  const handleMinTextChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setLocalMin(e.target.value)
    },
    [],
  )

  const handleMaxTextChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setLocalMax(e.target.value)
    },
    [],
  )

  const handleInputCommit = useCallback(() => {
    let newMin = parseInt(localMin, 10)
    let newMax = parseInt(localMax, 10)

    // Fallbacks if the user deletes everything
    if (isNaN(newMin)) newMin = min
    if (isNaN(newMax)) newMax = max

    // Enforce absolute boundaries
    if (newMin < min) newMin = min
    if (newMax > max) newMax = max

    // Prevent crossing the streams
    if (newMin > newMax) {
      const temp = newMin
      newMin = newMax
      newMax = temp
    }

    setLocalMin(newMin.toString())
    setLocalMax(newMax.toString())
    setSliderMin(newMin)
    setSliderMax(newMax)

    // Trigger URL update only if values changed
    if (newMin !== prevValue[0] || newMax !== prevValue[1]) {
      onValueCommit([newMin, newMax])
    }
  }, [localMin, localMax, min, max, prevValue, onValueCommit])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") handleInputCommit()
    },
    [handleInputCommit],
  )

  // --- HANDLERS FOR DRAGGING THE THUMBS ---
  const handleSliderMinChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newMin = Math.min(parseInt(e.target.value, 10), sliderMax)
      setSliderMin(newMin)
      setLocalMin(newMin.toString())
    },
    [sliderMax],
  )

  const handleSliderMaxChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newMax = Math.max(parseInt(e.target.value, 10), sliderMin)
      setSliderMax(newMax)
      setLocalMax(newMax.toString())
    },
    [sliderMin],
  )

  const handleSliderCommit = useCallback(() => {
    if (sliderMin !== prevValue[0] || sliderMax !== prevValue[1]) {
      onValueCommit([sliderMin, sliderMax])
    }
  }, [sliderMin, sliderMax, prevValue, onValueCommit])
  // --- RENDER LOGIC ---
  const range = max - min || 1 // prevent divide by zero
  const minPercent = ((sliderMin - min) / range) * 100
  const maxPercent = ((sliderMax - min) / range) * 100

  const trackStyle = useMemo(
    () => ({ left: `${minPercent}%`, right: `${100 - maxPercent}%` }),
    [minPercent, maxPercent],
  )

  // We abstract the huge CSS string for the native webkit/moz thumbs to keep the JSX clean
  const thumbStyles = `
    absolute top-1/2 -translate-y-1/2 left-0 w-full appearance-none bg-transparent pointer-events-none 
    [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-card [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:cursor-pointer 
    [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-card [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:shadow-sm [&::-moz-range-thumb]:cursor-pointer
  `

  return (
    <div className='flex w-full flex-col gap-6 pt-1 pb-2'>
      {/* 1. Dual Number Inputs (True Flex Layout) */}
      <div className='flex items-center justify-between gap-3'>
        {/* Min Input */}
        <div className='group flex flex-1 items-center gap-2 rounded-xl border-2 border-border bg-card px-3 py-2 transition-all focus-within:border-primary'>
          <span className='pointer-events-none shrink-0 select-none text-[10px] font-bold uppercase tracking-wider text-muted-foreground transition-colors group-focus-within:text-primary'>
            Min
          </span>
          <Input
            type='number'
            min={min}
            max={max}
            value={localMin}
            onChange={handleMinTextChange}
            onBlur={handleInputCommit}
            onKeyDown={handleKeyDown}
            className='hide-spin-button w-full border-none bg-transparent p-0 text-sm font-semibold text-foreground outline-none focus:ring-0'
            aria-label='Minimum price'
          />
        </div>

        <div className='h-[2px] w-3 shrink-0 rounded-full bg-border' />

        {/* Max Input */}
        <div className='group flex flex-1 items-center gap-2 rounded-xl border-2 border-border bg-card px-3 py-2 transition-all focus-within:border-primary'>
          <span className='pointer-events-none shrink-0 select-none text-[10px] font-bold uppercase tracking-wider text-muted-foreground transition-colors group-focus-within:text-primary'>
            Max
          </span>
          <Input
            type='number'
            min={min}
            max={max}
            value={localMax}
            onChange={handleMaxTextChange}
            onBlur={handleInputCommit}
            onKeyDown={handleKeyDown}
            className='hide-spin-button w-full border-none bg-transparent p-0 text-sm font-semibold text-foreground outline-none focus:ring-0'
            aria-label='Maximum price'
          />
        </div>
      </div>

      {/* 2. Dual Range Visual Track */}
      <div className='relative flex h-6 items-center px-1'>
        {/* Background Track */}
        <div className='absolute left-0 right-0 mx-1 h-1.5 rounded-full bg-border' />

        {/* Active Track */}
        <div
          className='pointer-events-none absolute mx-1 h-1.5 rounded-full bg-primary'
          style={trackStyle}
        />

        {/* Min Thumb */}
        {/* INTENTIONAL: Dual-thumb HTML5 range input primitive */}
        {/* oxlint-disable-next-line react/forbid-elements */}
        <input
          type='range'
          min={min}
          max={max}
          value={sliderMin}
          onChange={handleSliderMinChange}
          onMouseUp={handleSliderCommit}
          onTouchEnd={handleSliderCommit}
          className={`${thumbStyles} z-10`}
          aria-label='Minimum price slider'
        />

        {/* Max Thumb */}
        {/* INTENTIONAL: Dual-thumb HTML5 range input primitive */}
        {/* oxlint-disable-next-line react/forbid-elements */}
        <input
          type='range'
          min={min}
          max={max}
          value={sliderMax}
          onChange={handleSliderMaxChange}
          onMouseUp={handleSliderCommit}
          onTouchEnd={handleSliderCommit}
          className={`${thumbStyles} z-20`}
          aria-label='Maximum price slider'
        />
      </div>
    </div>
  )
}
