export interface Ball {
  x: number
  y: number
  dx: number
  dy: number
}

export interface Brick {
  x: number
  y: number
  alive: boolean
  hue: number
  solid: boolean
}

export interface Paddle {
  x: number
}

export type GameState = 'idle' | 'playing' | 'won' | 'lost'
export type CellType = 0 | 1 | 2 // empty / normal / solid
export type EditorTool = 'pen' | 'solid' | 'eraser'
export type DrawMode = 'free' | 'area'
