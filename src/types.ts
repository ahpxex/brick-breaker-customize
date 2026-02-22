export type GameStatus = 'menu' | 'playing' | 'paused' | 'gameOver'

export type Difficulty = 'easy' | 'medium' | 'hard'

export type BrickPatternName = 'classic' | 'pyramid' | 'checkerboard' | 'random'

export type PowerUpType = 'multiBall' | 'largePaddle' | 'slowBall'

export interface Position {
  x: number
  y: number
}

export interface Velocity {
  dx: number
  dy: number
}

export interface Brick {
  id: number
  position: Position
  width: number
  height: number
  color: string
  health: number
  maxHealth: number
  points: number
  powerUpType?: PowerUpType
}

export interface Ball {
  id: number
  position: Position
  velocity: Velocity
  radius: number
  isStuck: boolean
}

export interface Paddle {
  position: Position
  width: number
  height: number
  baseWidth: number
  speed: number
}

export interface FallingPowerUp {
  id: number
  type: PowerUpType
  position: Position
  size: number
  velocityY: number
}

export interface ActivePowerUp {
  type: PowerUpType
  remainingMs: number
  durationMs: number
}

export interface DifficultyConfig {
  ballSpeed: number
  paddleWidth: number
  brickRows: number
}

export interface BrickPattern {
  name: BrickPatternName
  label: string
  shouldPlaceBrick: (
    row: number,
    column: number,
    rowCount: number,
    columnCount: number,
  ) => boolean
}

export interface EngineSnapshot {
  difficulty: Difficulty
  pattern: BrickPatternName
  score: number
  combo: number
  multiplier: number
  balls: Ball[]
  paddle: Paddle
  bricks: Brick[]
  fallingPowerUps: FallingPowerUp[]
  activePowerUps: ActivePowerUp[]
}

export interface EngineUpdateResult {
  gameOver: boolean
  levelCleared: boolean
}

export interface GameHud {
  score: number
  combo: number
  multiplier: number
  bricksRemaining: number
  ballsInPlay: number
  activePowerUps: ActivePowerUp[]
}
