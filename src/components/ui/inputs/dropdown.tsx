'use client'

import { useState, useRef, useEffect } from 'react'
import { TbChevronDown, TbCheck } from 'react-icons/tb'

export interface DropdownOption {
  label: string
  value: string
}

export interface DropdownProps {
  options: DropdownOption[]
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  placeholder?: string
  className?: string
  name?: string
  required?: boolean
}

export function Dropdown({
  options,
  value,
  defaultValue = '',
  onChange,
  placeholder = 'Select an option...',
  className = '',
  name,
  required,
}: DropdownProps) {
  const [internalValue, setInternalValue] = useState(defaultValue)
  const isControlled = value !== undefined
  const currentValue = isControlled ? value : internalValue

  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const activeOption = options.find(opt => opt.value === currentValue)

  const handleSelect = (val: string) => {
    if (!isControlled) setInternalValue(val)
    onChange?.(val)
    setIsOpen(false)
  }

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div className={`relative w-full ${className}`} ref={containerRef}>
      {/* Visually-hidden form-participating input for standard form submission & validation */}
      {name && (
        <input
          type='text'
          name={name}
          value={currentValue}
          required={required}
          readOnly
          tabIndex={-1}
          aria-hidden='true'
          className='sr-only'
        />
      )}

      <button
        type='button'
        onClick={() => setIsOpen(!isOpen)}
        className='flex w-full items-center justify-between gap-2 rounded-3xl border border-border/50 bg-surface-variant/30 px-4 py-2 text-sm text-ink transition-colors duration-200 hover:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/50'
        aria-haspopup='listbox'
        aria-expanded={isOpen}
      >
        <span className={activeOption ? 'text-ink' : 'text-ink-muted'}>
          {activeOption ? activeOption.label : placeholder}
        </span>
        <TbChevronDown
          className={`h-4 w-4 text-ink-muted transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <ul
          className='glass absolute right-0 top-full z-50 mt-2 flex min-w-full flex-col gap-1 overflow-hidden rounded-3xl p-2 shadow-xl animate-in fade-in slide-in-from-top-1 duration-200'
          role='listbox'
        >
          {options.map(option => {
            const isSelected = option.value === currentValue
            return (
              <li key={option.value} role='option' aria-selected={isSelected}>
                <button
                  type='button'
                  onClick={() => handleSelect(option.value)}
                  className={`flex w-full items-center justify-between rounded-3xl px-3 py-2 text-left text-sm transition-all duration-200 ${
                    isSelected
                      ? 'bg-primary/10 font-bold text-primary'
                      : 'text-ink hover:bg-surface-variant/50'
                  }`}
                >
                  <span className='truncate'>{option.label}</span>
                  {isSelected && (
                    <TbCheck className='h-4 w-4 shrink-0 text-primary' />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
