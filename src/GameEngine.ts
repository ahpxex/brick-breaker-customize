import type { Ball, Brick, CellType, GameState } from './types'
import {
  BALL_R, BALL_SPEED, PADDLE_W, PADDLE_H,
  BRICK_GAP, BRICK_SIZE, BRICK_TOP,
  INITIAL_LIVES,
} from './constants'

const MAX_BOUNCE_ANGLE = Math.PI / 3
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max)

export class GameEngine {
  W = 0
  H = 0
  paddleY = 0
  ball: Ball = { x: 0, y: 0, dx: 0, dy: 0 }
  bricks: Brick[] = []
  paddleX = 0
  score = 0
  lives = INITIAL_LIVES
  state: GameState = 'idle'
  private stuck = true
  private grid: CellType[] | null = null
  private gridCols = 0
  private gridRows = 0

  resize(w: number, h: number) {
    this.W = w
    this.H = h
    this.paddleY = h - 40
    this.reset()
  }

  loadGrid(grid: CellType[], cols: number, rows: number) {
    this.grid = grid
    this.gridCols = cols
    this.gridRows = rows
  }

  reset() {
    this.paddleX = (this.W - PADDLE_W) / 2
    this.score = 0
    this.lives = INITIAL_LIVES
    this.state = 'idle'
    this.stickBall()
    if (this.grid) this.buildFromGrid()
    else this.buildBricks()
  }

  private buildFromGrid() {
    this.bricks = []
    const step = BRICK_SIZE + BRICK_GAP
    for (let r = 0; r < this.gridRows; r++) {
      const hue = (r / this.gridRows) * 300
      for (let c = 0; c < this.gridCols; c++) {
        const cell = this.grid![r * this.gridCols + c]
        if (cell === 0) continue
        this.bricks.push({
          x: BRICK_GAP + c * step,
          y: BRICK_TOP + r * step,
          alive: true,
          hue,
          solid: cell === 2,
        })
      }
    }
  }

  private buildBricks() {
    this.bricks = []
    const step = BRICK_SIZE + BRICK_GAP
    const cols = Math.floor((this.W - BRICK_GAP) / step)
    const maxBrickHeight = this.paddleY - 120
    const rows = Math.floor((maxBrickHeight - BRICK_TOP) / step)
    for (let r = 0; r < rows; r++) {
      const hue = (r / rows) * 300
      for (let c = 0; c < cols; c++) {
        this.bricks.push({
          x: BRICK_GAP + c * step,
          y: BRICK_TOP + r * step,
          alive: true,
          hue,
          solid: false,
        })
      }
    }
  }

  private stickBall() {
    this.stuck = true
    this.ball = {
      x: this.paddleX + PADDLE_W / 2,
      y: this.paddleY - BALL_R,
      dx: 0,
      dy: 0,
    }
  }

  launch() {
    if (!this.stuck) return
    this.stuck = false
    const angle = (Math.random() - 0.5) * Math.PI / 3
    this.ball.dx = BALL_SPEED * Math.sin(angle)
    this.ball.dy = -BALL_SPEED * Math.cos(angle)
  }

  update(dt: number, paddleX: number) {
    this.paddleX = clamp(paddleX, 0, this.W - PADDLE_W)

    if (this.stuck) {
      this.ball.x = this.paddleX + PADDLE_W / 2
      this.ball.y = this.paddleY - BALL_R
      return
    }

    const b = this.ball
    b.x += b.dx * dt
    b.y += b.dy * dt

    if (b.x - BALL_R <= 0) { b.x = BALL_R; b.dx = Math.abs(b.dx) }
    if (b.x + BALL_R >= this.W) { b.x = this.W - BALL_R; b.dx = -Math.abs(b.dx) }
    if (b.y - BALL_R <= 0) { b.y = BALL_R; b.dy = Math.abs(b.dy) }

    if (
      b.dy > 0 &&
      b.y + BALL_R >= this.paddleY &&
      b.y - BALL_R <= this.paddleY + PADDLE_H &&
      b.x >= this.paddleX &&
      b.x <= this.paddleX + PADDLE_W
    ) {
      const hit = (b.x - (this.paddleX + PADDLE_W / 2)) / (PADDLE_W / 2)
      const angle = clamp(hit, -1, 1) * MAX_BOUNCE_ANGLE
      b.dx = BALL_SPEED * Math.sin(angle)
      b.dy = -BALL_SPEED * Math.cos(angle)
      b.y = this.paddleY - BALL_R
    }

    for (const brick of this.bricks) {
      if (!brick.alive) continue
      const nx = clamp(b.x, brick.x, brick.x + BRICK_SIZE)
      const ny = clamp(b.y, brick.y, brick.y + BRICK_SIZE)
      const dx = b.x - nx
      const dy = b.y - ny
      if (dx * dx + dy * dy <= BALL_R * BALL_R) {
        if (!brick.solid) {
          brick.alive = false
          this.score += 10
        }
        if (Math.abs(dx) > Math.abs(dy)) b.dx *= -1
        else b.dy *= -1
        break
      }
    }

    if (b.y - BALL_R > this.H) {
      this.lives--
      if (this.lives <= 0) this.state = 'lost'
      else this.stickBall()
    }

    if (this.bricks.every(br => br.solid || !br.alive)) this.state = 'won'
  }
}
