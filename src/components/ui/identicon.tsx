import React from 'react'

type IdenticonProps = {
  seed: string
  size?: number
  className?: string
}

export function Identicon({ seed, size = 40, className = '' }: IdenticonProps) {
  // Simple deterministic hash of the seed string
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash)
  }

  // Generate a hue based on the hash (0 - 360)
  const hue = Math.abs(hash % 360)
  // High contrast saturation and lightness
  const color = `hsl(${hue}, 70%, 50%)`
  const bg = `hsl(${(hue + 180) % 360}, 20%, 92%)` // complementary subtle bg

  // Build a 5x5 symmetric grid (columns 0, 1, 2 determine columns 3, 4)
  const grid: boolean[] = []
  for (let i = 0; i < 15; i++) {
    grid[i] = ((hash >> i) & 1) === 1
  }

  // Map to 5x5 grid
  const cells: boolean[][] = Array.from({ length: 5 }, () =>
    Array(5).fill(false)
  )
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const idx = row * 3 + col
      const val = grid[idx] ?? false
      const cellsRow = cells[row]
      if (cellsRow) {
        cellsRow[col] = val
        cellsRow[4 - col] = val // mirror column to create symmetric pixel-art
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox='0 0 5 5'
      className={`rounded-full overflow-hidden shrink-0 ${className}`}
      style={{ backgroundColor: bg }}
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
        })
      )}
    </svg>
  )
}
