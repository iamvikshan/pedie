import { useMemo } from "react"

type IdenticonProps = {
  seed: string
  size?: number
  className?: string
}

function buildCells(hash: number): boolean[][] {
  const grid: boolean[] = []
  for (let i = 0; i < 15; i++) {
    grid[i] = ((hash >> i) & 1) === 1
  }

  const cells: boolean[][] = Array.from({ length: 5 }, () =>
    Array<boolean>(5).fill(false),
  )
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const idx = row * 3 + col
      const val = grid[idx] ?? false
      const cellsRow = cells[row]
      if (cellsRow) {
        cellsRow[col] = val
        cellsRow[4 - col] = val
      }
    }
  }
  return cells
}

export function Identicon({ seed, size = 40, className = "" }: IdenticonProps) {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash)
  }

  const hue = Math.abs(hash % 360)
  const color = `hsl(${hue}, 70%, 50%)`
  const bg = `hsl(${(hue + 180) % 360}, 20%, 92%)`

  const cells = useMemo(() => buildCells(hash), [hash])

  const containerStyle = useMemo(() => ({ backgroundColor: bg }), [bg])

  return (
    <svg
      width={size}
      height={size}
      viewBox='0 0 5 5'
      className={`rounded-full overflow-hidden shrink-0 ${className}`}
      style={containerStyle}
      aria-hidden='true'
    >
      {cells.map((rowArr, rowIndex) =>
        rowArr.map((isActive, colIndex) => {
          if (!isActive) return null
          return (
            <rect
              key={`${rowIndex}-${colIndex}`}
              x={colIndex}
              y={rowIndex}
              width={1}
              height={1}
              fill={color}
            />
          )
        }),
      )}
    </svg>
  )
}
