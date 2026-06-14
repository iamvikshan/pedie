/**
 * Generic file export utility to handle CSV compilation and downloads safely outside components.
 */
export function exportToCsv<T>(
  data: T[],
  headers: string[],
  rowMapper: (item: T) => (string | number | boolean | null | undefined)[],
  filename: string
): void {
  const csvRows = [
    headers.join(','),
    ...data.map(item =>
      rowMapper(item)
        .map(val => {
          let formatted = val === null || val === undefined ? '' : String(val)
          if (
            formatted.startsWith('=') ||
            formatted.startsWith('+') ||
            formatted.startsWith('-') ||
            formatted.startsWith('@')
          ) {
            formatted = `'${formatted}`
          }
          return `"${formatted.replace(/"/g, '""')}"`
        })
        .join(',')
    ),
  ]

  const blob = new Blob([csvRows.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
