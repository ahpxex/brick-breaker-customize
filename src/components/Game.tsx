import { useCallback, useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { GameEngine } from '../GameEngine'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLOR_TOKENS,
  HUD_SYNC_INTERVAL_MS,
  POWER_UP_CONFIG,
} from '../constants'
import type {
  BrickPatternName,
  Difficulty,
  EngineSnapshot,
  GameHud,
  GameStatus,
} from '../types'

interface GameProps {
  difficulty: Difficulty
  pattern: BrickPatternName
  status: GameStatus
  resetNonce: number
  onStatusChange: (status: GameStatus) => void
  onHudUpdate: (hud: GameHud) => void
}

const drawScene = (
  ctx: CanvasRenderingContext2D,
  snapshot: EngineSnapshot,
  status: GameStatus,
): void => {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  ctx.fillStyle = COLOR_TOKENS.canvasBackground
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  for (const brick of snapshot.bricks) {
    ctx.fillStyle = brick.color
    ctx.fillRect(brick.position.x, brick.position.y, brick.width, brick.height)

    ctx.strokeStyle = COLOR_TOKENS.brickStroke
    ctx.lineWidth = 1
    ctx.strokeRect(brick.position.x, brick.position.y, brick.width, brick.height)
  }

  ctx.fillStyle = COLOR_TOKENS.paddle
  ctx.fillRect(
    snapshot.paddle.position.x,
    snapshot.paddle.position.y,
    snapshot.paddle.width,
    snapshot.paddle.height,
  )

  ctx.fillStyle = COLOR_TOKENS.ball
  for (const ball of snapshot.balls) {
    ctx.beginPath()
    ctx.arc(ball.position.x, ball.position.y, ball.radius, 0, Math.PI * 2)
    ctx.fill()
  }

  for (const powerUp of snapshot.fallingPowerUps) {
    const meta = POWER_UP_CONFIG[powerUp.type]

    ctx.fillStyle = meta.color
    ctx.fillRect(powerUp.position.x, powerUp.position.y, powerUp.size, powerUp.size)

    ctx.fillStyle = COLOR_TOKENS.powerUpText
    ctx.font = '700 10px "Avenir Next", "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      meta.badge,
      powerUp.position.x + powerUp.size / 2,
      powerUp.position.y + powerUp.size / 2,
    )
  }

  if (status !== 'playing') {
    const titleByState: Record<GameStatus, string> = {
      menu: 'Click or press Space to launch',
      paused: 'Paused',
      gameOver: 'Game Over',
      playing: '',
    }

    const subtitleByState: Partial<Record<GameStatus, string>> = {
      menu: 'Move paddle with mouse/touch or arrow keys',
      paused: 'Press Space to resume',
      gameOver: 'Press Reset to start a new run',
    }

    ctx.fillStyle = COLOR_TOKENS.overlayBackground
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

    ctx.fillStyle = COLOR_TOKENS.overlayText
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '700 30px "Avenir Next", "Segoe UI", sans-serif'
    ctx.fillText(titleByState[status], CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 12)

    const subtitle = subtitleByState[status]
    if (subtitle) {
      ctx.font = '500 16px "Avenir Next", "Segoe UI", sans-serif'
      ctx.fillText(subtitle, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 24)
    }
  }
}

const mapHud = (snapshot: EngineSnapshot): GameHud => ({
  score: snapshot.score,
  combo: snapshot.combo,
  multiplier: snapshot.multiplier,
  bricksRemaining: snapshot.bricks.length,
  ballsInPlay: snapshot.balls.length,
  activePowerUps: snapshot.activePowerUps,
})

export function Game({
  difficulty,
  pattern,
  status,
  resetNonce,
  onStatusChange,
  onHudUpdate,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const engineRef = useRef<GameEngine | null>(null)
  const statusRef = useRef(status)
  const onStatusChangeRef = useRef(onStatusChange)
  const onHudUpdateRef = useRef(onHudUpdate)
  const keysRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    statusRef.current = status
  }, [status])

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange
  }, [onStatusChange])

  useEffect(() => {
    onHudUpdateRef.current = onHudUpdate
  }, [onHudUpdate])

  useEffect(() => {
    const engine = engineRef.current

    if (!engine) {
      return
    }

    if (status === 'playing') {
      engine.launchBalls()
    }
  }, [status])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
        keysRef.current.add(event.code)
        event.preventDefault()
      }

      if (event.code === 'Space') {
        event.preventDefault()

        if (statusRef.current === 'menu' || statusRef.current === 'paused') {
          onStatusChangeRef.current('playing')
        }
      }
    }

    const onKeyUp = (event: KeyboardEvent): void => {
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
        keysRef.current.delete(event.code)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }

    const context = canvas.getContext('2d')
    if (!context) {
      return
    }

    const engine = new GameEngine(difficulty, pattern)
    engineRef.current = engine

    const startedAt = performance.now()
    const initialSnapshot = engine.getSnapshot(startedAt)
    drawScene(context, initialSnapshot, statusRef.current)
    onHudUpdateRef.current(mapHud(initialSnapshot))

    let lastFrameTime = startedAt
    let hudAccumulator = 0
    let animationFrameId = 0

    const loop = (timestamp: number): void => {
      const deltaMs = Math.min(timestamp - lastFrameTime, 40)
      lastFrameTime = timestamp

      const horizontalDirection =
        (keysRef.current.has('ArrowRight') ? 1 : 0) - (keysRef.current.has('ArrowLeft') ? 1 : 0)

      if (horizontalDirection !== 0) {
        engine.movePaddleBy(horizontalDirection, deltaMs)
      }

      const currentStatus = statusRef.current

      if (currentStatus === 'playing') {
        const result = engine.update(deltaMs, timestamp)

        if (result.levelCleared) {
          engine.launchBalls()
        }

        if (result.gameOver) {
          onStatusChangeRef.current('gameOver')
        }
      }

      const snapshot = engine.getSnapshot(timestamp)
      drawScene(context, snapshot, statusRef.current)

      hudAccumulator += deltaMs
      if (hudAccumulator >= HUD_SYNC_INTERVAL_MS || statusRef.current !== 'playing') {
        onHudUpdateRef.current(mapHud(snapshot))
        hudAccumulator = 0
      }

      animationFrameId = window.requestAnimationFrame(loop)
    }

    animationFrameId = window.requestAnimationFrame(loop)

    return () => {
      window.cancelAnimationFrame(animationFrameId)
    }
  }, [difficulty, pattern, resetNonce])

  const updatePaddleFromPointer = useCallback((event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    const engine = engineRef.current

    if (!canvas || !engine) {
      return
    }

    const bounds = canvas.getBoundingClientRect()
    const xOnCanvas = ((event.clientX - bounds.left) / bounds.width) * CANVAS_WIDTH

    engine.setPaddleCenter(xOnCanvas)
  }, [])

  const handlePointerDown = useCallback((event: ReactPointerEvent<HTMLCanvasElement>) => {
    updatePaddleFromPointer(event)

    if (statusRef.current === 'menu' || statusRef.current === 'paused') {
      onStatusChangeRef.current('playing')
    }
  }, [updatePaddleFromPointer])

  return (
    <div className="game-frame">
      <canvas
        ref={canvasRef}
        className="game-frame__canvas"
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        onPointerMove={updatePaddleFromPointer}
        onPointerDown={handlePointerDown}
        aria-label="Brick breaker game canvas"
      />
      <p className="game-frame__hint">
        Paddle: mouse, touch, or arrow keys. Launch/Resume: click canvas or press Space.
      </p>
    </div>
  )
}
