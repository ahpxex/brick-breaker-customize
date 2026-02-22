import type { Ball, Brick, CellType, GameState, Perk } from './types'
import {
  BALL_R, BALL_SPEED, PADDLE_W, PADDLE_H,
  BRICK_GAP, BRICK_SIZE, BRICK_TOP,
  INITIAL_LIVES,
} from './constants'

const MAX_BOUNCE_ANGLE = Math.PI / 3
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max)
const PERK_DROP_RATE = 0.04
const PERK_SIZE = 14
const MAX_BALLS = 1000
const PERK_SPEED = 120

export class GameEngine {
  W = 0
  H = 0
  paddleY = 0
  balls: Ball[] = []
  get ball() { return this.balls[0] ?? { x: 0, y: 0, dx: 0, dy: 0 } }
  bricks: Brick[] = []
  perks: Perk[] = []
  paddleX = 0
  score = 0
  lives = INITIAL_LIVES
  ballSpeed = BALL_SPEED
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
    this.perks = []
    this.balls = []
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
    this.balls = [{
      x: this.paddleX + PADDLE_W / 2,
      y: this.paddleY - BALL_R,
      dx: 0,
      dy: 0,
    }]
  }

  launch() {
    if (!this.stuck) return
    this.stuck = false
    const angle = (Math.random() - 0.5) * Math.PI / 3
    this.balls[0].dx = this.ballSpeed * Math.sin(angle)
    this.balls[0].dy = -this.ballSpeed * Math.cos(angle)
  }

  private spawnBalls(count: number) {
    const room = MAX_BALLS - this.balls.length
    const n = Math.min(count, room)
    for (let i = 0; i < n; i++) {
      const angle = (Math.random() - 0.5) * Math.PI / 2
      this.balls.push({
        x: this.paddleX + PADDLE_W / 2,
        y: this.paddleY - BALL_R,
        dx: this.ballSpeed * Math.sin(angle),
        dy: -this.ballSpeed * Math.cos(angle),
      })
    }
  }

  private multiplyBalls() {
    if (this.balls.length >= MAX_BALLS) return
    const existing = [...this.balls]
    for (const b of existing) {
      if (this.balls.length >= MAX_BALLS) break
      for (let i = 0; i < 2; i++) {
        if (this.balls.length >= MAX_BALLS) break
        const angle = (Math.random() - 0.5) * Math.PI / 3
        const speed = Math.sqrt(b.dx * b.dx + b.dy * b.dy)
        this.balls.push({
          x: b.x, y: b.y,
          dx: speed * Math.sin(angle),
          dy: -speed * Math.cos(angle),
        })
      }
    }
  }

  private maybeDropPerk(x: number, y: number) {
    if (Math.random() < PERK_DROP_RATE) {
      this.perks.push({
        x, y,
        dy: PERK_SPEED,
        type: Math.random() < 0.5 ? '+3' : 'x3',
      })
    }
  }

  update(dt: number, paddleX: number) {
    this.paddleX = clamp(paddleX, 0, this.W - PADDLE_W)

    if (this.stuck) {
      this.balls[0].x = this.paddleX + PADDLE_W / 2
      this.balls[0].y = this.paddleY - BALL_R
      return
    }

    for (const b of this.balls) {
      b.x += b.dx * dt
      b.y += b.dy * dt

      if (b.x - BALL_R <= 0) { b.x = BALL_R; b.dx = Math.abs(b.dx) }
      if (b.x + BALL_R >= this.W) { b.x = this.W - BALL_R; b.dx = -Math.abs(b.dx) }
      if (b.y - BALL_R <= 0) { b.y = BALL_R; b.dy = Math.abs(b.dy) }

      let hitPaddle = false
      if (
        b.dy > 0 &&
        b.y + BALL_R >= this.paddleY &&
        b.y - BALL_R <= this.paddleY + PADDLE_H &&
        b.x >= this.paddleX &&
        b.x <= this.paddleX + PADDLE_W
      ) {
        const hit = (b.x - (this.paddleX + PADDLE_W / 2)) / (PADDLE_W / 2)
        const angle = clamp(hit, -1, 1) * MAX_BOUNCE_ANGLE
        b.dx = this.ballSpeed * Math.sin(angle)
        b.dy = -this.ballSpeed * Math.cos(angle)
        b.y = this.paddleY - BALL_R
        hitPaddle = true
      }

      if (!hitPaddle) {
        for (let iter = 0; iter < 3; iter++) {
          let hit = false
          for (const brick of this.bricks) {
            if (!brick.alive) continue
            const nx = clamp(b.x, brick.x, brick.x + BRICK_SIZE)
            const ny = clamp(b.y, brick.y, brick.y + BRICK_SIZE)
            let dx = b.x - nx
            let dy = b.y - ny
            const dist2 = dx * dx + dy * dy
            if (dist2 <= BALL_R * BALL_R) {
              if (!brick.solid) {
                brick.alive = false
                this.score += 10
                this.maybeDropPerk(brick.x + BRICK_SIZE / 2, brick.y + BRICK_SIZE / 2)
              }
              // if ball center is inside brick, use entry direction to escape
              if (dist2 < 0.001) {
                dx = -b.dx; dy = -b.dy
                const len = Math.sqrt(dx * dx + dy * dy) || 1
                dx /= len; dy /= len
                b.x = nx + dx * BALL_R
                b.y = ny + dy * BALL_R
              } else {
                const dist = Math.sqrt(dist2)
                b.x += (dx / dist) * (BALL_R - dist)
                b.y += (dy / dist) * (BALL_R - dist)
              }
              if (iter === 0) {
                if (Math.abs(dx) > Math.abs(dy)) b.dx = Math.abs(b.dx) * (dx > 0 ? 1 : -1)
                else b.dy = Math.abs(b.dy) * (dy > 0 ? 1 : -1)
              }
              hit = true
              break
            }
          }
          if (!hit) break
        }
      }
    }

    // remove balls that fell off
    this.balls = this.balls.filter(b => b.y - BALL_R <= this.H)

    if (this.balls.length === 0) {
      this.lives--
      if (this.lives <= 0) this.state = 'lost'
      else this.stickBall()
    }

    // update perks
    for (const p of this.perks) p.y += p.dy * dt
    // check paddle catch
    this.perks = this.perks.filter(p => {
      if (
        p.y + PERK_SIZE / 2 >= this.paddleY &&
        p.y - PERK_SIZE / 2 <= this.paddleY + PADDLE_H &&
        p.x >= this.paddleX &&
        p.x <= this.paddleX + PADDLE_W
      ) {
        if (p.type === '+3') this.spawnBalls(3)
        else this.multiplyBalls()
        return false
      }
      return p.y - PERK_SIZE / 2 <= this.H
    })

    if (this.bricks.every(br => br.solid || !br.alive)) this.state = 'won'
  }
}
