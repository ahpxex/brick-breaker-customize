import { useEffect, useRef, useState } from 'react'
import { GameEngine } from '../GameEngine'
import type { CellType, EditorTool } from '../types'
import {
  BALL_R, PADDLE_W, PADDLE_H, PADDLE_SPEED, BRICK_SIZE, BRICK_GAP, BRICK_TOP,
} from '../constants'
import { presets, presetNames } from '../presets'

function getGridDims(w: number, h: number) {
  const step = BRICK_SIZE + BRICK_GAP
  const cols = Math.floor((w - BRICK_GAP) / step)
  const rows = Math.floor((h - 40 - 120 - BRICK_TOP) / step)
  return { cols, rows }
}

export function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [mode, setMode] = useState<'editor' | 'game'>('editor')
  const [tool, setTool] = useState<EditorTool>('pen')
  const [preset, setPreset] = useState('Full')
  const stateRef = useRef({ mode: 'editor' as 'editor' | 'game', tool: 'pen' as EditorTool })

  useEffect(() => { stateRef.current.mode = mode }, [mode])
  useEffect(() => { stateRef.current.tool = tool }, [tool])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const engine = new GameEngine()

    let cols = 0, rows = 0
    let grid: CellType[] = []
    let hoverCell = { c: -1, r: -1 }

    const initGrid = (w: number, h: number) => {
      const d = getGridDims(w, h)
      cols = d.cols; rows = d.rows
      grid = presets['Full'](cols, rows)
    }

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      engine.resize(canvas.width, canvas.height)
      initGrid(canvas.width, canvas.height)
    }
    resize()

    let mouseX = engine.paddleX + PADDLE_W / 2
    const keys = new Set<string>()
    let lastTime = 0
    let painting = false

    const cellAt = (ex: number, ey: number) => {
      const step = BRICK_SIZE + BRICK_GAP
      const c = Math.floor((ex - BRICK_GAP) / step)
      const r = Math.floor((ey - BRICK_TOP) / step)
      if (c >= 0 && c < cols && r >= 0 && r < rows) return { c, r }
      return null
    }

    const paint = (ex: number, ey: number) => {
      const cell = cellAt(ex, ey)
      if (!cell) return
      const t = stateRef.current.tool
      grid[cell.r * cols + cell.c] = t === 'pen' ? 1 : t === 'solid' ? 2 : 0
    }

    const startGame = () => {
      engine.loadGrid([...grid], cols, rows)
      engine.reset()
      stateRef.current.mode = 'game'
      setMode('game')
    }

    const backToEditor = () => {
      stateRef.current.mode = 'editor'
      setMode('editor')
    }

    const onPointerDown = (e: PointerEvent) => {
      if (stateRef.current.mode === 'editor') {
        painting = true
        paint(e.clientX, e.clientY)
      } else {
        mouseX = e.clientX
        if (engine.state === 'idle') {
          engine.state = 'playing'
          engine.launch()
        } else if (engine.state === 'playing') {
          engine.launch()
        }
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (stateRef.current.mode === 'editor') {
        const cell = cellAt(e.clientX, e.clientY)
        hoverCell = cell || { c: -1, r: -1 }
        if (painting) paint(e.clientX, e.clientY)
      } else {
        mouseX = e.clientX
      }
    }

    const onPointerUp = () => { painting = false }

    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.mode === 'game') {
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          keys.add(e.code); e.preventDefault()
        }
        if (e.code === 'Space') {
          e.preventDefault()
          if (engine.state === 'idle') { engine.state = 'playing'; engine.launch() }
          else if (engine.state === 'playing') engine.launch()
        }
      }
    }
    const onKeyUp = (e: KeyboardEvent) => { keys.delete(e.code) }

    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('resize', resize)

    // expose for React state setters
    ;(window as any).__bb_startGame = startGame
    ;(window as any).__bb_backToEditor = backToEditor
    ;(window as any).__bb_setGrid = (name: string) => {
      grid = presets[name](cols, rows)
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0a111b'
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      if (stateRef.current.mode === 'editor') {
        const step = BRICK_SIZE + BRICK_GAP
        for (let r = 0; r < rows; r++) {
          const hue = (r / rows) * 300
          for (let c = 0; c < cols; c++) {
            const cell = grid[r * cols + c]
            const x = BRICK_GAP + c * step
            const y = BRICK_TOP + r * step
            if (cell === 1) {
              ctx.fillStyle = `hsl(${hue} 60% 55%)`
              ctx.fillRect(x, y, BRICK_SIZE, BRICK_SIZE)
            } else if (cell === 2) {
              ctx.fillStyle = `hsl(${hue} 30% 30%)`
              ctx.fillRect(x, y, BRICK_SIZE, BRICK_SIZE)
              ctx.strokeStyle = `hsl(${hue} 40% 50%)`
              ctx.lineWidth = 1
              ctx.strokeRect(x + 0.5, y + 0.5, BRICK_SIZE - 1, BRICK_SIZE - 1)
            } else {
              ctx.fillStyle = 'rgba(255,255,255,0.03)'
              ctx.fillRect(x, y, BRICK_SIZE, BRICK_SIZE)
            }
          }
        }
        // hover highlight
        if (hoverCell.c >= 0 && hoverCell.r >= 0) {
          const hx = BRICK_GAP + hoverCell.c * step
          const hy = BRICK_TOP + hoverCell.r * step
          ctx.strokeStyle = 'rgba(255,255,255,0.5)'
          ctx.lineWidth = 1
          ctx.strokeRect(hx, hy, BRICK_SIZE, BRICK_SIZE)
        }
      } else {
        // game mode drawing
        for (const brick of engine.bricks) {
          if (!brick.alive) continue
          if (brick.solid) {
            ctx.fillStyle = `hsl(${brick.hue} 30% 30%)`
            ctx.fillRect(brick.x, brick.y, BRICK_SIZE, BRICK_SIZE)
            ctx.strokeStyle = `hsl(${brick.hue} 40% 50%)`
            ctx.lineWidth = 1
            ctx.strokeRect(brick.x + 0.5, brick.y + 0.5, BRICK_SIZE - 1, BRICK_SIZE - 1)
          } else {
            ctx.fillStyle = `hsl(${brick.hue} 60% 55%)`
            ctx.fillRect(brick.x, brick.y, BRICK_SIZE, BRICK_SIZE)
          }
        }

        const textMain = getComputedStyle(document.documentElement).getPropertyValue('--text-main').trim() || '#e7eff8'
        ctx.fillStyle = textMain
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

        const muted = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim() || '#aab8c9'
        ctx.fillStyle = muted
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
            ctx.fillText(`Score: ${engine.score}`, cx, cy + 20)
          } else if (engine.state === 'lost') {
            ctx.font = '700 34px "Avenir Next", "Segoe UI", sans-serif'
            ctx.fillText('Game Over', cx, cy - 18)
            ctx.font = '400 16px "Avenir Next", "Segoe UI", sans-serif'
            ctx.fillText(`Score: ${engine.score}`, cx, cy + 20)
          }
        }
      }
    }

    const loop = (time: number) => {
      const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.035) : 0
      lastTime = time

      if (stateRef.current.mode === 'game') {
        const dir = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)
        if (dir !== 0) mouseX = engine.paddleX + PADDLE_W / 2 + dir * PADDLE_SPEED * dt
        if (engine.state === 'playing') engine.update(dt, mouseX - PADDLE_W / 2)
        else engine.update(0, mouseX - PADDLE_W / 2)
      }

      draw()
      requestAnimationFrame(loop)
    }

    const raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('resize', resize)
      delete (window as any).__bb_startGame
      delete (window as any).__bb_backToEditor
      delete (window as any).__bb_setGrid
    }
  }, [])

  const tools: { key: EditorTool; label: string }[] = [
    { key: 'pen', label: 'Pen' },
    { key: 'solid', label: 'Solid' },
    { key: 'eraser', label: 'Eraser' },
  ]

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas ref={canvasRef} style={{ touchAction: 'none', cursor: mode === 'editor' ? 'crosshair' : 'none' }} />
      <div className="toolbar">
        {mode === 'editor' ? (
          <>
            {tools.map(t => (
              <button
                key={t.key}
                className={`tb-btn${tool === t.key ? ' active' : ''}`}
                onClick={() => setTool(t.key)}
              >{t.label}</button>
            ))}
            <span className="tb-sep" />
            <select
              className="tb-select"
              value={preset}
              onChange={e => {
                setPreset(e.target.value)
                ;(window as any).__bb_setGrid?.(e.target.value)
              }}
            >
              {presetNames.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <span className="tb-sep" />
            <button className="tb-btn play-btn" onClick={() => (window as any).__bb_startGame?.()}>
              Play
            </button>
          </>
        ) : (
          <button className="tb-btn" onClick={() => (window as any).__bb_backToEditor?.()}>
            Back to Editor
          </button>
        )}
      </div>
    </div>
  )
}
