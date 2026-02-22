import {
  BALL_RADIUS,
  BASE_BRICK_POINTS,
  BRICK_COLUMNS,
  BRICK_GAP,
  BRICK_HEIGHT,
  BRICK_PATTERN_DEFINITIONS,
  BRICK_SIDE_PADDING,
  BRICK_TOP_OFFSET,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLOR_TOKENS,
  DIFFICULTY_PRESETS,
  LEVEL_CLEAR_BONUS,
  MAX_BALLS,
  PADDLE_BASE_SPEED,
  PADDLE_HEIGHT,
  POWER_UP_CONFIG,
  POWER_UP_DROP_CHANCE,
  POWER_UP_FALL_SPEED,
  POWER_UP_SIZE,
  POWER_UP_TYPES,
} from './constants'
import type {
  ActivePowerUp,
  Ball,
  Brick,
  BrickPatternName,
  Difficulty,
  DifficultyConfig,
  EngineSnapshot,
  EngineUpdateResult,
  FallingPowerUp,
  Paddle,
  Position,
  PowerUpType,
  Velocity,
} from './types'

const FRAME_MS = 1000 / 60
const MAX_BOUNCE_ANGLE = Math.PI / 3
const LARGE_PADDLE_SCALE = 1.5
const SLOW_BALL_FACTOR = 0.6

const clamp = (value: number, min: number, max: number): number => {
  return Math.min(Math.max(value, min), max)
}

const getSpeed = (velocity: Velocity): number => {
  return Math.hypot(velocity.dx, velocity.dy)
}

const clonePosition = (position: Position): Position => ({
  x: position.x,
  y: position.y,
})

const cloneVelocity = (velocity: Velocity): Velocity => ({
  dx: velocity.dx,
  dy: velocity.dy,
})

export class GameEngine {
  private difficulty: Difficulty
  private pattern: BrickPatternName
  private config: DifficultyConfig

  private paddle: Paddle
  private balls: Ball[] = []
  private bricks: Brick[] = []
  private fallingPowerUps: FallingPowerUp[] = []

  private score = 0
  private combo = 0

  private nextBallId = 1
  private nextBrickId = 1
  private nextPowerUpId = 1

  private activePowerUpExpiries = new Map<PowerUpType, number>()

  constructor(difficulty: Difficulty, pattern: BrickPatternName) {
    this.difficulty = difficulty
    this.pattern = pattern
    this.config = DIFFICULTY_PRESETS[difficulty]
    this.paddle = this.createPaddle(this.config.paddleWidth)
    this.reset(difficulty, pattern)
  }

  public reset(difficulty = this.difficulty, pattern = this.pattern): void {
    this.difficulty = difficulty
    this.pattern = pattern
    this.config = DIFFICULTY_PRESETS[difficulty]

    this.score = 0
    this.combo = 0

    this.nextBallId = 1
    this.nextBrickId = 1
    this.nextPowerUpId = 1

    this.activePowerUpExpiries.clear()

    this.paddle = this.createPaddle(this.config.paddleWidth)
    this.balls = [this.createBall(true)]
    this.bricks = this.generateBricks()
    this.fallingPowerUps = []
  }

  public setPaddleCenter(centerX: number): void {
    const nextX = clamp(centerX - this.paddle.width / 2, 0, CANVAS_WIDTH - this.paddle.width)
    this.paddle.position.x = nextX
    this.syncStuckBallsToPaddle()
  }

  public movePaddleBy(direction: number, deltaMs: number): void {
    if (direction === 0) {
      return
    }

    const normalizedDelta = clamp(deltaMs / FRAME_MS, 0.5, 2.25)
    const deltaX = direction * this.paddle.speed * normalizedDelta
    const nextX = clamp(this.paddle.position.x + deltaX, 0, CANVAS_WIDTH - this.paddle.width)

    this.paddle.position.x = nextX
    this.syncStuckBallsToPaddle()
  }

  public launchBalls(): void {
    if (this.balls.length === 0) {
      this.balls.push(this.createBall(false))
    }

    const speed = this.getEffectiveBallSpeed()

    for (const ball of this.balls) {
      if (!ball.isStuck) {
        continue
      }

      const horizontal = (Math.random() * 2 - 1) * speed * 0.75
      const verticalMagnitude = Math.sqrt(
        Math.max(speed * speed - horizontal * horizontal, speed * speed * 0.2),
      )

      ball.velocity.dx = horizontal
      ball.velocity.dy = -verticalMagnitude
      ball.isStuck = false
    }
  }

  public resetBall(): void {
    this.combo = 0
    this.balls = [this.createBall(true)]
  }

  public update(deltaMs: number, now: number): EngineUpdateResult {
    const normalizedDelta = clamp(deltaMs / FRAME_MS, 0.4, 2.5)

    this.updateTimedPowerUps(now)
    this.updateFallingPowerUps(normalizedDelta, now)

    const survivingBalls: Ball[] = []

    for (const ball of this.balls) {
      if (ball.isStuck) {
        this.positionBallOnPaddle(ball)
        survivingBalls.push(ball)
        continue
      }

      ball.position.x += ball.velocity.dx * normalizedDelta
      ball.position.y += ball.velocity.dy * normalizedDelta

      this.checkWallCollision(ball)
      this.checkPaddleCollision(ball)
      this.checkBrickCollision(ball)

      if (ball.position.y - ball.radius > CANVAS_HEIGHT) {
        this.combo = 0
        continue
      }

      survivingBalls.push(ball)
    }

    this.balls = survivingBalls

    if (this.balls.length === 0) {
      return {
        gameOver: true,
        levelCleared: false,
      }
    }

    if (this.bricks.length === 0) {
      this.score += LEVEL_CLEAR_BONUS
      this.combo = 0
      this.bricks = this.generateBricks()
      this.fallingPowerUps = []
      this.resetBall()

      return {
        gameOver: false,
        levelCleared: true,
      }
    }

    return {
      gameOver: false,
      levelCleared: false,
    }
  }

  public generateBricks(): Brick[] {
    const bricks: Brick[] = []
    const rowCount = this.config.brickRows

    const brickWidth =
      (CANVAS_WIDTH - BRICK_SIDE_PADDING * 2 - BRICK_GAP * (BRICK_COLUMNS - 1)) / BRICK_COLUMNS

    const pattern = BRICK_PATTERN_DEFINITIONS[this.pattern]

    for (let row = 0; row < rowCount; row += 1) {
      for (let column = 0; column < BRICK_COLUMNS; column += 1) {
        if (!pattern.shouldPlaceBrick(row, column, rowCount, BRICK_COLUMNS)) {
          continue
        }

        bricks.push(this.createBrick(row, column, brickWidth))
      }
    }

    if (bricks.length === 0) {
      for (let column = 0; column < BRICK_COLUMNS; column += 1) {
        bricks.push(this.createBrick(0, column, brickWidth))
      }
    }

    return bricks
  }

  public getSnapshot(now: number): EngineSnapshot {
    const activePowerUps: ActivePowerUp[] = Array.from(this.activePowerUpExpiries.entries())
      .filter(([, expiresAt]) => expiresAt > now)
      .map(([type, expiresAt]) => ({
        type,
        remainingMs: Math.max(0, expiresAt - now),
        durationMs: POWER_UP_CONFIG[type].durationMs,
      }))
      .sort((a, b) => a.remainingMs - b.remainingMs)

    return {
      difficulty: this.difficulty,
      pattern: this.pattern,
      score: this.score,
      combo: this.combo,
      multiplier: this.getComboMultiplier(),
      balls: this.balls.map((ball) => ({
        id: ball.id,
        radius: ball.radius,
        isStuck: ball.isStuck,
        position: clonePosition(ball.position),
        velocity: cloneVelocity(ball.velocity),
      })),
      paddle: {
        ...this.paddle,
        position: clonePosition(this.paddle.position),
      },
      bricks: this.bricks.map((brick) => ({
        ...brick,
        position: clonePosition(brick.position),
      })),
      fallingPowerUps: this.fallingPowerUps.map((powerUp) => ({
        ...powerUp,
        position: clonePosition(powerUp.position),
      })),
      activePowerUps,
    }
  }

  private createPaddle(width: number): Paddle {
    return {
      position: {
        x: (CANVAS_WIDTH - width) / 2,
        y: CANVAS_HEIGHT - 40,
      },
      width,
      baseWidth: width,
      height: PADDLE_HEIGHT,
      speed: PADDLE_BASE_SPEED,
    }
  }

  private createBall(isStuck: boolean): Ball {
    const speed = this.getEffectiveBallSpeed()
    const direction = Math.random() > 0.5 ? 1 : -1

    return {
      id: this.nextBallId++,
      radius: BALL_RADIUS,
      isStuck,
      position: {
        x: this.paddle.position.x + this.paddle.width / 2,
        y: this.paddle.position.y - BALL_RADIUS - 2,
      },
      velocity: isStuck
        ? {
            dx: 0,
            dy: 0,
          }
        : {
            dx: speed * 0.55 * direction,
            dy: -speed,
          },
    }
  }

  private createBrick(row: number, column: number, brickWidth: number): Brick {
    const x = BRICK_SIDE_PADDING + column * (brickWidth + BRICK_GAP)
    const y = BRICK_TOP_OFFSET + row * (BRICK_HEIGHT + BRICK_GAP)

    return {
      id: this.nextBrickId++,
      position: { x, y },
      width: brickWidth,
      height: BRICK_HEIGHT,
      color: COLOR_TOKENS.brickShades[(row + column) % COLOR_TOKENS.brickShades.length],
      health: 1,
      maxHealth: 1,
      points: BASE_BRICK_POINTS,
      powerUpType: this.rollPowerUpType(),
    }
  }

  private rollPowerUpType(): PowerUpType | undefined {
    if (Math.random() > POWER_UP_DROP_CHANCE) {
      return undefined
    }

    const index = Math.floor(Math.random() * POWER_UP_TYPES.length)
    return POWER_UP_TYPES[index]
  }

  private positionBallOnPaddle(ball: Ball): void {
    ball.position.x = this.paddle.position.x + this.paddle.width / 2
    ball.position.y = this.paddle.position.y - ball.radius - 2
  }

  private syncStuckBallsToPaddle(): void {
    for (const ball of this.balls) {
      if (!ball.isStuck) {
        continue
      }

      this.positionBallOnPaddle(ball)
    }
  }

  private checkWallCollision(ball: Ball): void {
    if (ball.position.x - ball.radius <= 0) {
      ball.position.x = ball.radius
      ball.velocity.dx = Math.abs(ball.velocity.dx)
    }

    if (ball.position.x + ball.radius >= CANVAS_WIDTH) {
      ball.position.x = CANVAS_WIDTH - ball.radius
      ball.velocity.dx = -Math.abs(ball.velocity.dx)
    }

    if (ball.position.y - ball.radius <= 0) {
      ball.position.y = ball.radius
      ball.velocity.dy = Math.abs(ball.velocity.dy)
    }
  }

  private checkPaddleCollision(ball: Ball): void {
    if (ball.velocity.dy <= 0) {
      return
    }

    const paddleLeft = this.paddle.position.x
    const paddleRight = this.paddle.position.x + this.paddle.width
    const paddleTop = this.paddle.position.y
    const paddleBottom = this.paddle.position.y + this.paddle.height

    const intersectsHorizontally =
      ball.position.x + ball.radius >= paddleLeft && ball.position.x - ball.radius <= paddleRight
    const intersectsVertically =
      ball.position.y + ball.radius >= paddleTop && ball.position.y - ball.radius <= paddleBottom

    if (!intersectsHorizontally || !intersectsVertically) {
      return
    }

    const paddleCenterX = this.paddle.position.x + this.paddle.width / 2
    const hitRatio = clamp((ball.position.x - paddleCenterX) / (this.paddle.width / 2), -1, 1)

    const speed = Math.max(getSpeed(ball.velocity), this.getEffectiveBallSpeed())
    const bounceAngle = hitRatio * MAX_BOUNCE_ANGLE

    ball.velocity.dx = speed * Math.sin(bounceAngle)
    ball.velocity.dy = -Math.abs(speed * Math.cos(bounceAngle))
    ball.position.y = paddleTop - ball.radius - 0.5
  }

  private checkBrickCollision(ball: Ball): void {
    for (let i = 0; i < this.bricks.length; i += 1) {
      const brick = this.bricks[i]

      if (!this.circleIntersectsRect(ball.position, ball.radius, brick.position, brick.width, brick.height)) {
        continue
      }

      this.resolveBrickBounce(ball, brick)
      brick.health -= 1

      if (brick.health <= 0) {
        this.combo += 1
        this.score += brick.points * this.getComboMultiplier()

        if (brick.powerUpType) {
          this.spawnPowerUp(brick)
        }

        this.bricks.splice(i, 1)
      }

      return
    }
  }

  private resolveBrickBounce(ball: Ball, brick: Brick): void {
    const left = brick.position.x
    const right = brick.position.x + brick.width
    const top = brick.position.y
    const bottom = brick.position.y + brick.height

    const nearestX = clamp(ball.position.x, left, right)
    const nearestY = clamp(ball.position.y, top, bottom)

    const deltaX = ball.position.x - nearestX
    const deltaY = ball.position.y - nearestY

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      ball.velocity.dx *= -1
      const correction = ball.radius - Math.abs(deltaX)
      ball.position.x += Math.sign(deltaX || ball.velocity.dx) * Math.max(correction, 0)
      return
    }

    ball.velocity.dy *= -1
    const correction = ball.radius - Math.abs(deltaY)
    ball.position.y += Math.sign(deltaY || ball.velocity.dy) * Math.max(correction, 0)
  }

  private spawnPowerUp(brick: Brick): void {
    if (!brick.powerUpType) {
      return
    }

    this.fallingPowerUps.push({
      id: this.nextPowerUpId++,
      type: brick.powerUpType,
      position: {
        x: brick.position.x + brick.width / 2 - POWER_UP_SIZE / 2,
        y: brick.position.y + brick.height / 2 - POWER_UP_SIZE / 2,
      },
      size: POWER_UP_SIZE,
      velocityY: POWER_UP_FALL_SPEED,
    })
  }

  private updateFallingPowerUps(normalizedDelta: number, now: number): void {
    const remainingPowerUps: FallingPowerUp[] = []

    for (const powerUp of this.fallingPowerUps) {
      powerUp.position.y += powerUp.velocityY * normalizedDelta

      if (this.checkPowerUpPaddleCollision(powerUp)) {
        this.activatePowerUp(powerUp.type, now)
        continue
      }

      if (powerUp.position.y > CANVAS_HEIGHT) {
        continue
      }

      remainingPowerUps.push(powerUp)
    }

    this.fallingPowerUps = remainingPowerUps
  }

  private checkPowerUpPaddleCollision(powerUp: FallingPowerUp): boolean {
    const paddleLeft = this.paddle.position.x
    const paddleRight = this.paddle.position.x + this.paddle.width
    const paddleTop = this.paddle.position.y
    const paddleBottom = this.paddle.position.y + this.paddle.height

    const powerLeft = powerUp.position.x
    const powerRight = powerUp.position.x + powerUp.size
    const powerTop = powerUp.position.y
    const powerBottom = powerUp.position.y + powerUp.size

    return (
      powerRight >= paddleLeft &&
      powerLeft <= paddleRight &&
      powerBottom >= paddleTop &&
      powerTop <= paddleBottom
    )
  }

  private activatePowerUp(type: PowerUpType, now: number): void {
    if (type === 'multiBall') {
      this.spawnAdditionalBalls(2)
      return
    }

    const duration = POWER_UP_CONFIG[type].durationMs
    const nextExpiry = now + duration
    const existingExpiry = this.activePowerUpExpiries.get(type)

    this.activePowerUpExpiries.set(type, existingExpiry ? Math.max(existingExpiry, nextExpiry) : nextExpiry)

    if (existingExpiry) {
      return
    }

    if (type === 'largePaddle') {
      this.applyLargePaddle(true)
      return
    }

    if (type === 'slowBall') {
      this.scaleActiveBalls(SLOW_BALL_FACTOR)
    }
  }

  private updateTimedPowerUps(now: number): void {
    for (const [type, expiresAt] of Array.from(this.activePowerUpExpiries.entries())) {
      if (expiresAt > now) {
        continue
      }

      this.activePowerUpExpiries.delete(type)

      if (type === 'largePaddle') {
        this.applyLargePaddle(false)
        continue
      }

      if (type === 'slowBall') {
        this.scaleActiveBalls(1 / SLOW_BALL_FACTOR)
      }
    }
  }

  private applyLargePaddle(enabled: boolean): void {
    this.paddle.width = enabled
      ? Math.min(this.paddle.baseWidth * LARGE_PADDLE_SCALE, CANVAS_WIDTH - 12)
      : this.paddle.baseWidth

    this.paddle.position.x = clamp(this.paddle.position.x, 0, CANVAS_WIDTH - this.paddle.width)
    this.syncStuckBallsToPaddle()
  }

  private scaleActiveBalls(factor: number): void {
    for (const ball of this.balls) {
      if (ball.isStuck) {
        continue
      }

      ball.velocity.dx *= factor
      ball.velocity.dy *= factor
    }
  }

  private spawnAdditionalBalls(count: number): void {
    if (this.balls.length >= MAX_BALLS) {
      return
    }

    let sourceBall = this.balls.find((ball) => !ball.isStuck)

    if (!sourceBall) {
      this.launchBalls()
      sourceBall = this.balls.find((ball) => !ball.isStuck)
    }

    if (!sourceBall) {
      return
    }

    const availableSlots = MAX_BALLS - this.balls.length
    const spawnCount = Math.min(count, availableSlots)

    const sourceSpeed = Math.max(getSpeed(sourceBall.velocity), this.getEffectiveBallSpeed())
    const sourceAngle = Math.atan2(sourceBall.velocity.dy, sourceBall.velocity.dx)
    const angleOffsets = [-0.35, 0.35]

    for (let i = 0; i < spawnCount; i += 1) {
      const angle = sourceAngle + angleOffsets[i % angleOffsets.length]

      this.balls.push({
        id: this.nextBallId++,
        radius: BALL_RADIUS,
        isStuck: false,
        position: {
          x: sourceBall.position.x,
          y: sourceBall.position.y,
        },
        velocity: {
          dx: Math.cos(angle) * sourceSpeed,
          dy: Math.sin(angle) * sourceSpeed,
        },
      })
    }
  }

  private getEffectiveBallSpeed(): number {
    const isSlowBallActive = this.activePowerUpExpiries.has('slowBall')
    return this.config.ballSpeed * (isSlowBallActive ? SLOW_BALL_FACTOR : 1)
  }

  private getComboMultiplier(): number {
    if (this.combo <= 1) {
      return 1
    }

    return Math.min(6, 1 + Math.floor((this.combo - 1) / 4))
  }

  private circleIntersectsRect(
    center: Position,
    radius: number,
    rectPosition: Position,
    rectWidth: number,
    rectHeight: number,
  ): boolean {
    const nearestX = clamp(center.x, rectPosition.x, rectPosition.x + rectWidth)
    const nearestY = clamp(center.y, rectPosition.y, rectPosition.y + rectHeight)

    const dx = center.x - nearestX
    const dy = center.y - nearestY

    return dx * dx + dy * dy <= radius * radius
  }
}
