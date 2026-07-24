import { SearchField } from "@components/ui/inputs/search-field"

type GridSearchInputProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  isPending?: boolean
}

/**
 * Admin grid search — a thin shell over the SearchField primitive. The leading
 * search icon (with a pending spinner), the bare input, and the clear button
 * all come from the primitive; no bespoke chrome or absolute-positioned icon.
 */
export function GridSearchInput({
  value,
  onChange,
  placeholder = "Search...",
  isPending = false,
}: GridSearchInputProps) {
  return (
    <SearchField
      type='text'
      fieldSize='sm'
      containerClassName='w-full max-w-sm'
      value={value}
      onChange={e => {
        onChange(e.target.value)
      }}
      onClear={() => {
        onChange("")
      }}
      isLoading={isPending}
      placeholder={placeholder}
      aria-label={placeholder}
    />
  )
}
