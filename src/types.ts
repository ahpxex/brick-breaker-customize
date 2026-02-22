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
}

export interface Paddle {
  x: number
}

export type GameState = 'idle' | 'playing' | 'won' | 'lost'
