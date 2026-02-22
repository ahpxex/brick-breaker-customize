import { useEffect, useRef } from 'react'
import { GameEngine } from '../GameEngine'
import {
  BALL_R, PADDLE_W, PADDLE_H, PADDLE_SPEED, BRICK_SIZE,
} from '../constants'

export function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const engine = new GameEngine()

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      const wasPlaying = engine.state === 'playing'
      engine.resize(canvas.width, canvas.height)
      if (wasPlaying) {
        engine.state = 'idle'
      }
    }
    resize()

    let mouseX = engine.paddleX + PADDLE_W / 2
    const keys = new Set<string>()
    let lastTime = 0

    const onPointerMove = (e: PointerEvent) => { mouseX = e.clientX }

    const onClick = () => {
      if (engine.state === 'idle') {
        engine.state = 'playing'
        engine.launch()
      } else if (engine.state === 'won' || engine.state === 'lost') {
        engine.reset()
      } else if (engine.state === 'playing') {
        engine.launch()
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        keys.add(e.code)
        e.preventDefault()
      }
      if (e.code === 'Space') { e.preventDefault(); onClick() }
    }
    const onKeyUp = (e: KeyboardEvent) => { keys.delete(e.code) }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerdown', (e) => { onPointerMove(e); onClick() })
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('resize', resize)

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0a111b'
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      for (const brick of engine.bricks) {
        if (!brick.alive) continue
        ctx.fillStyle = `hsl(${brick.hue} 60% 55%)`
        ctx.fillRect(brick.x, brick.y, BRICK_SIZE, BRICK_SIZE)
      }

      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-main').trim() || '#e7eff8'
      ctx.beginPath()
      ctx.roundRect(engine.paddleX, engine.paddleY, PADDLE_W, PADDLE_H, 7)
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.shadowColor = 'rgba(255,255,255,0.6)'
      ctx.shadowBlur = 10
      ctx.beginPath()
      ctx.arc(engine.ball.x, engine.ball.y, BALL_R, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0

      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim() || '#aab8c9'
      ctx.font = '500 14px "Avenir Next", "Segoe UI", sans-serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'bottom'
      ctx.fillText(`Score: ${engine.score}`, 12, canvas.height - 12)
      ctx.textAlign = 'right'
      ctx.fillText(`Lives: ${engine.lives}`, canvas.width - 12, canvas.height - 12)

      if (engine.state !== 'playing') {
        ctx.fillStyle = 'rgba(0,0,0,0.4)'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.fillStyle = '#fff'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        const cx = canvas.width / 2, cy = canvas.height / 2

        if (engine.state === 'idle') {
          ctx.font = '600 28px "Avenir Next", "Segoe UI", sans-serif'
          ctx.fillText('Click to Start', cx, cy)
        } else if (engine.state === 'won') {
          ctx.font = '700 34px "Avenir Next", "Segoe UI", sans-serif'
          ctx.fillText('You Win!', cx, cy - 18)
          ctx.font = '400 16px "Avenir Next", "Segoe UI", sans-serif'
          ctx.fillText(`Score: ${engine.score}  --  Click to restart`, cx, cy + 20)
        } else if (engine.state === 'lost') {
          ctx.font = '700 34px "Avenir Next", "Segoe UI", sans-serif'
          ctx.fillText('Game Over', cx, cy - 18)
          ctx.font = '400 16px "Avenir Next", "Segoe UI", sans-serif'
          ctx.fillText(`Score: ${engine.score}  --  Click to restart`, cx, cy + 20)
        }
      }
    }

    const loop = (time: number) => {
      const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.035) : 0
      lastTime = time

      const dir = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)
      if (dir !== 0) mouseX = engine.paddleX + PADDLE_W / 2 + dir * PADDLE_SPEED * dt

      if (engine.state === 'playing') engine.update(dt, mouseX - PADDLE_W / 2)
      else engine.update(0, mouseX - PADDLE_W / 2)

      draw()
      requestAnimationFrame(loop)
    }

    const raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={canvasRef} style={{ touchAction: 'none', cursor: 'none' }} />
}
