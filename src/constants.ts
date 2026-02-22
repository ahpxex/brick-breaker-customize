import type {
  BrickPattern,
  BrickPatternName,
  Difficulty,
  DifficultyConfig,
  PowerUpType,
} from './types'

export const CANVAS_WIDTH = 800
export const CANVAS_HEIGHT = 600

export const BALL_RADIUS = 7
export const PADDLE_HEIGHT = 14
export const PADDLE_BASE_SPEED = 9

export const BRICK_COLUMNS = 10
export const BRICK_HEIGHT = 24
export const BRICK_GAP = 8
export const BRICK_TOP_OFFSET = 72
export const BRICK_SIDE_PADDING = 36

export const POWER_UP_SIZE = 18
export const POWER_UP_DROP_CHANCE = 0.2
export const POWER_UP_FALL_SPEED = 2.6

export const BASE_BRICK_POINTS = 10
export const LEVEL_CLEAR_BONUS = 500
export const MAX_BALLS = 5

export const HUD_SYNC_INTERVAL_MS = 90

export const DIFFICULTY_PRESETS: Record<Difficulty, DifficultyConfig> = {
  easy: {
    ballSpeed: 3,
    paddleWidth: 120,
    brickRows: 3,
  },
  medium: {
    ballSpeed: 5,
    paddleWidth: 100,
    brickRows: 5,
  },
  hard: {
    ballSpeed: 7,
    paddleWidth: 80,
    brickRows: 7,
  },
}

export const BRICK_PATTERN_DEFINITIONS: Record<BrickPatternName, BrickPattern> = {
  classic: {
    name: 'classic',
    label: 'Classic Grid',
    shouldPlaceBrick: () => true,
  },
  pyramid: {
    name: 'pyramid',
    label: 'Pyramid',
    shouldPlaceBrick: (row, column, rowCount, columnCount) => {
      const center = (columnCount - 1) / 2
      const scaledSpan = Math.max(0, Math.round((row / Math.max(rowCount - 1, 1)) * center))
      return Math.abs(column - center) <= scaledSpan + 0.35
    },
  },
  checkerboard: {
    name: 'checkerboard',
    label: 'Checkerboard',
    shouldPlaceBrick: (row, column) => (row + column) % 2 === 0,
  },
  random: {
    name: 'random',
    label: 'Random Scatter',
    shouldPlaceBrick: () => Math.random() > 0.35,
  },
}

export const POWER_UP_TYPES: PowerUpType[] = ['multiBall', 'largePaddle', 'slowBall']

export const POWER_UP_CONFIG: Record<
  PowerUpType,
  { durationMs: number; label: string; badge: string; color: string }
> = {
  multiBall: {
    durationMs: 0,
    label: 'Multi Ball',
    badge: 'MB',
    color: '#0284c7',
  },
  largePaddle: {
    durationMs: 10_000,
    label: 'Large Paddle',
    badge: 'LP',
    color: '#16a34a',
  },
  slowBall: {
    durationMs: 8_000,
    label: 'Slow Ball',
    badge: 'SB',
    color: '#ea580c',
  },
}

export const COLOR_TOKENS = {
  canvasBackground: '#f3f6fb',
  paddle: '#0f172a',
  ball: '#f97316',
  brickShades: ['#334155', '#475569', '#64748b', '#94a3b8'],
  brickStroke: '#e2e8f0',
  powerUpText: '#ffffff',
  overlayText: '#0f172a',
  overlayBackground: 'rgba(248, 250, 252, 0.8)',
}

export const DIFFICULTY_OPTIONS = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
] as const

export const PATTERN_OPTIONS = [
  { value: 'classic', label: 'Classic Grid' },
  { value: 'pyramid', label: 'Pyramid' },
  { value: 'checkerboard', label: 'Checkerboard' },
  { value: 'random', label: 'Random Scatter' },
] as const
