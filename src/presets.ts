import type { CellType } from './types'

type PresetFn = (cols: number, rows: number) => CellType[]

export const presets: Record<string, PresetFn> = {
  Full: (cols, rows) => Array(cols * rows).fill(1),
  Empty: (cols, rows) => Array(cols * rows).fill(0),
  Border: (cols, rows) => Array.from({ length: cols * rows }, (_, i) => {
    const c = i % cols, r = Math.floor(i / cols)
    return (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) ? 1 : 0
  }),
  Cross: (cols, rows) => Array.from({ length: cols * rows }, (_, i) => {
    const c = i % cols, r = Math.floor(i / cols)
    const mc = Math.floor(cols / 2), mr = Math.floor(rows / 2)
    return (Math.abs(c - mc) <= 1 || Math.abs(r - mr) <= 1) ? 0 : 1
  }),
  Heart: (cols, rows) => {
    const grid: CellType[] = Array(cols * rows).fill(0)
    const cx = cols / 2, cy = rows * 0.45
    const s = Math.min(cols, rows) * 0.4
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c - cx) / s
        const y = -(r - cy) / s
        const v = (x * x + y * y - 1) ** 3 - x * x * y * y * y
        if (v <= 0) grid[r * cols + c] = 1
      }
    }
    return grid
  },
  Checkerboard: (cols, rows) => Array.from({ length: cols * rows }, (_, i) => {
    const c = i % cols, r = Math.floor(i / cols)
    return ((c + r) % 2 === 0) ? 1 : 0
  }),
  Diagonal: (cols, rows) => Array.from({ length: cols * rows }, (_, i) => {
    const c = i % cols, r = Math.floor(i / cols)
    return ((c + r) % 3 === 0) ? 1 : 0
  }),
}

export const presetNames = Object.keys(presets)
