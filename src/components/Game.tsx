import { useEffect, useRef, useState } from 'react'
import { GameEngine } from '../GameEngine'
import type { CellType, DrawMode, EditorTool } from '../types'
import {
  BALL_R, BALL_SPEED, PADDLE_W, PADDLE_H, PADDLE_SPEED, BRICK_SIZE, BRICK_GAP, BRICK_TOP,
  INITIAL_LIVES,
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
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'won' | 'lost'>('idle')
  const [tool, setTool] = useState<EditorTool>('pen')
  const [drawMode, setDrawMode] = useState<DrawMode>('free')
  const [radius, setRadius] = useState(0)
  const [preset, setPreset] = useState(() => {
    const saved = localStorage.getItem('bb_preset')
    if (saved) {
      const custom = JSON.parse(localStorage.getItem('bb_custom_presets') || '{}')
      if (presets[saved] || custom[saved]) return saved
    }
    return 'Cross'
  })
  const [lives, setLives] = useState(INITIAL_LIVES)
  const [speed, setSpeed] = useState(BALL_SPEED)
  const [customPresets, setCustomPresets] = useState<Record<string, CellType[]>>(() => {
    try { return JSON.parse(localStorage.getItem('bb_custom_presets') || '{}') } catch { return {} }
  })
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [saveDialog, setSaveDialog] = useState(false)
  const [saveName, setSaveName] = useState('')
  const stateRef = useRef({
    mode: 'editor' as 'editor' | 'game',
    tool: 'pen' as EditorTool,
    drawMode: 'free' as DrawMode,
    radius: 0,
    lives: INITIAL_LIVES,
    speed: BALL_SPEED,
  })

  useEffect(() => { stateRef.current.mode = mode }, [mode])
  useEffect(() => { stateRef.current.tool = tool }, [tool])
  useEffect(() => { stateRef.current.drawMode = drawMode }, [drawMode])
  useEffect(() => { stateRef.current.radius = radius }, [radius])
  useEffect(() => { stateRef.current.lives = lives }, [lives])
  useEffect(() => { stateRef.current.speed = speed }, [speed])
  useEffect(() => { localStorage.setItem('bb_preset', preset) }, [preset])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const engine = new GameEngine()

    let cols = 0, rows = 0
    let grid: CellType[] = []
    let hoverCell = { c: -1, r: -1 }
    let dragStart: { c: number; r: number } | null = null
    let dragEnd: { c: number; r: number } | null = null

    // undo/redo
    const undoStack: CellType[][] = []
    const redoStack: CellType[][] = []
    const pushUndo = () => {
      undoStack.push([...grid])
      redoStack.length = 0
    }
    const persistGrid = () => {
      localStorage.setItem('bb_grid', JSON.stringify({ cols, rows, grid }))
    }

    const initGrid = (w: number, h: number) => {
      const d = getGridDims(w, h)
      cols = d.cols; rows = d.rows
      const saved = localStorage.getItem('bb_grid')
      if (saved) {
        try {
          const data = JSON.parse(saved)
          if (data.cols === cols && data.rows === rows) {
            grid = data.grid
            undoStack.length = 0
            redoStack.length = 0
            return
          }
        } catch {}
      }
      grid = presets['Cross'](cols, rows)
      undoStack.length = 0
      redoStack.length = 0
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
    let lastPaintBlock = { bc: -1, br: -1 }

    const cellAt = (ex: number, ey: number) => {
      const step = BRICK_SIZE + BRICK_GAP
      const c = Math.floor((ex - BRICK_GAP) / step)
      const r = Math.floor((ey - BRICK_TOP) / step)
      if (c >= 0 && c < cols && r >= 0 && r < rows) return { c, r }
      return null
    }

    const cellValue = (): CellType => {
      const t = stateRef.current.tool
      return t === 'pen' ? 1 : t === 'solid' ? 2 : 0
    }

    // sub-grid: block size = radius + 1
    const blockRange = (cc: number, rc: number) => {
      const bs = stateRef.current.radius + 1
      const bc = Math.floor(cc / bs) * bs
      const br = Math.floor(rc / bs) * bs
      return {
        minC: bc, minR: br,
        maxC: Math.min(bc + bs - 1, cols - 1),
        maxR: Math.min(br + bs - 1, rows - 1),
      }
    }

    const blockId = (cc: number, rc: number) => {
      const bs = stateRef.current.radius + 1
      return { bc: Math.floor(cc / bs), br: Math.floor(rc / bs) }
    }

    const paintBlock = (cc: number, rc: number) => {
      const id = blockId(cc, rc)
      if (id.bc === lastPaintBlock.bc && id.br === lastPaintBlock.br) return
      lastPaintBlock = id
      pushUndo()
      const { minC, minR, maxC, maxR } = blockRange(cc, rc)
      const v = cellValue()
      for (let r = minR; r <= maxR; r++)
        for (let c = minC; c <= maxC; c++)
          grid[r * cols + c] = v
    }

    const paintLine = (c0: number, r0: number, c1: number, r1: number) => {
      let dc = Math.abs(c1 - c0), dr = Math.abs(r1 - r0)
      let sc = c0 < c1 ? 1 : -1, sr = r0 < r1 ? 1 : -1
      let err = dc - dr
      let c = c0, r = r0
      while (true) {
        paintBlock(c, r)
        if (c === c1 && r === r1) break
        const e2 = 2 * err
        if (e2 > -dr) { err -= dr; c += sc }
        if (e2 < dc) { err += dc; r += sr }
      }
    }

    let lastCell: { c: number; r: number } | null = null

    const fillRect = (c1: number, r1: number, c2: number, r2: number) => {
      const minC = Math.max(0, Math.min(c1, c2)), maxC = Math.min(cols - 1, Math.max(c1, c2))
      const minR = Math.max(0, Math.min(r1, r2)), maxR = Math.min(rows - 1, Math.max(r1, r2))
      const v = cellValue()
      for (let r = minR; r <= maxR; r++)
        for (let c = minC; c <= maxC; c++)
          grid[r * cols + c] = v
    }

    const startGame = () => {
      engine.loadGrid([...grid], cols, rows)
      engine.reset()
      engine.lives = stateRef.current.lives
      engine.ballSpeed = stateRef.current.speed
      engine.state = 'playing'
      engine.launch()
      stateRef.current.mode = 'game'
      setMode('game')
      canvas.requestPointerLock()
    }

    const backToEditor = () => {
      stateRef.current.mode = 'editor'
      setMode('editor')
      if (document.pointerLockElement === canvas) document.exitPointerLock()
    }

    const playAgain = () => {
      engine.reset()
      engine.lives = stateRef.current.lives
      engine.ballSpeed = stateRef.current.speed
      engine.state = 'playing'
      engine.launch()
      setGameState('playing')
      canvas.requestPointerLock()
    }

    const onPointerDown = (e: PointerEvent) => {
      if (stateRef.current.mode === 'editor') {
        const cell = cellAt(e.clientX, e.clientY)
        if (!cell) return
        if (stateRef.current.drawMode === 'free') {
          painting = true
          lastPaintBlock = { bc: -1, br: -1 }
          paintBlock(cell.c, cell.r)
          lastCell = cell
        } else {
          dragStart = cell
          dragEnd = cell
        }
      } else {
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
        if (stateRef.current.drawMode === 'free' && painting && cell) {
          if (lastCell) paintLine(lastCell.c, lastCell.r, cell.c, cell.r)
          else paintBlock(cell.c, cell.r)
          lastCell = cell
        } else if (stateRef.current.drawMode === 'area' && dragStart && cell) {
          dragEnd = cell
        }
      } else {
        mouseX += e.movementX
      }
    }

    const onPointerUp = () => {
      if (stateRef.current.drawMode === 'area' && dragStart && dragEnd) {
        pushUndo()
        fillRect(dragStart.c, dragStart.r, dragEnd.c, dragEnd.r)
        dragStart = null
        dragEnd = null
      }
      painting = false
      lastCell = null
      persistGrid()
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.mode === 'editor') {
        // undo: Ctrl+Z / Cmd+Z
        if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.code === 'KeyZ') {
          e.preventDefault()
          if (undoStack.length) {
            redoStack.push([...grid])
            grid = undoStack.pop()!
          }
          return
        }
        // redo: Ctrl+Shift+Z / Cmd+Shift+Z
        if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.code === 'KeyZ') {
          e.preventDefault()
          if (redoStack.length) {
            undoStack.push([...grid])
            grid = redoStack.pop()!
          }
          return
        }
        // radius shortcuts
        if (e.key === '=' || e.key === '+') {
          e.preventDefault()
          const nr = Math.min(stateRef.current.radius + 1, 10)
          stateRef.current.radius = nr
          setRadius(nr)
          return
        }
        if (e.key === '-') {
          e.preventDefault()
          const nr = Math.max(stateRef.current.radius - 1, 0)
          stateRef.current.radius = nr
          setRadius(nr)
          return
        }
      }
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

    ;(window as any).__bb_startGame = startGame
    ;(window as any).__bb_backToEditor = backToEditor
    ;(window as any).__bb_playAgain = playAgain
    ;(window as any).__bb_setGrid = (name: string) => {
      pushUndo()
      const custom = JSON.parse(localStorage.getItem('bb_custom_presets') || '{}')
      if (presets[name]) grid = presets[name](cols, rows)
      else if (custom[name]) grid = custom[name]
      persistGrid()
    }
    ;(window as any).__bb_undo = () => {
      if (undoStack.length) { redoStack.push([...grid]); grid = undoStack.pop()!; persistGrid() }
    }
    ;(window as any).__bb_redo = () => {
      if (redoStack.length) { undoStack.push([...grid]); grid = redoStack.pop()!; persistGrid() }
    }
    ;(window as any).__bb_setLives = (n: number) => { engine.lives = n }
    ;(window as any).__bb_save = (name: string) => {
      const custom = JSON.parse(localStorage.getItem('bb_custom_presets') || '{}')
      custom[name] = [...grid]
      localStorage.setItem('bb_custom_presets', JSON.stringify(custom))
      const blob = new Blob([JSON.stringify({ name, cols, rows, grid })], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `${name}.json`
      a.click()
      URL.revokeObjectURL(a.href)
    }
    ;(window as any).__bb_load = (onLoaded: (name: string, grid: CellType[]) => void) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.json'
      input.onchange = () => {
        const file = input.files?.[0]
        if (!file) return
        file.text().then(text => {
          try {
            const data = JSON.parse(text)
            if (Array.isArray(data.grid)) {
              const name = data.name || file.name.replace(/\.json$/, '')
              pushUndo()
              if (data.cols === cols && data.rows === rows) {
                grid = data.grid
              } else {
                grid = data.grid.slice(0, cols * rows)
                while (grid.length < cols * rows) grid.push(0)
              }
              persistGrid()
              const custom = JSON.parse(localStorage.getItem('bb_custom_presets') || '{}')
              custom[name] = [...grid]
              localStorage.setItem('bb_custom_presets', JSON.stringify(custom))
              onLoaded(name, [...grid])
            }
          } catch {}
        })
      }
      input.click()
    }
    ;(window as any).__bb_setSpeed = (n: number) => {
      const old = engine.ballSpeed
      engine.ballSpeed = n
      if (old > 0) {
        const ratio = n / old
        for (const b of engine.balls) { b.dx *= ratio; b.dy *= ratio }
      }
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

        // hover / preview highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'
        ctx.lineWidth = 1
        if (stateRef.current.drawMode === 'free' && hoverCell.c >= 0) {
          const { minC, minR, maxC, maxR } = blockRange(hoverCell.c, hoverCell.r)
          const rx = BRICK_GAP + minC * step
          const ry = BRICK_TOP + minR * step
          const rw = (maxC - minC + 1) * step - BRICK_GAP
          const rh = (maxR - minR + 1) * step - BRICK_GAP
          ctx.strokeRect(rx, ry, rw, rh)
        } else if (stateRef.current.drawMode === 'area' && dragStart && dragEnd) {
          const minC = Math.min(dragStart.c, dragEnd.c), maxC = Math.max(dragStart.c, dragEnd.c)
          const minR = Math.min(dragStart.r, dragEnd.r), maxR = Math.max(dragStart.r, dragEnd.r)
          const rx = BRICK_GAP + minC * step
          const ry = BRICK_TOP + minR * step
          const rw = (maxC - minC + 1) * step - BRICK_GAP
          const rh = (maxR - minR + 1) * step - BRICK_GAP
          ctx.strokeRect(rx, ry, rw, rh)
        } else if (stateRef.current.drawMode === 'area' && hoverCell.c >= 0) {
          ctx.strokeRect(BRICK_GAP + hoverCell.c * step, BRICK_TOP + hoverCell.r * step, BRICK_SIZE, BRICK_SIZE)
        }
      } else {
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
        for (const b of engine.balls) {
          ctx.beginPath()
          ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.shadowBlur = 0

        // draw perks
        for (const p of engine.perks) {
          ctx.fillStyle = p.type === '+3' ? 'rgba(80,200,120,0.9)' : 'rgba(200,120,255,0.9)'
          ctx.beginPath()
          ctx.arc(p.x, p.y, 7, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = '#fff'
          ctx.font = 'bold 9px "Avenir Next", sans-serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(p.type, p.x, p.y)
        }

        const muted = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim() || '#aab8c9'
        ctx.fillStyle = muted
        ctx.font = '500 14px "Avenir Next", "Segoe UI", sans-serif'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'bottom'
        ctx.fillText(`Score: ${engine.score}  Balls: ${engine.balls.length}`, 12, canvas.height - 12)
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

    let lastGameState = engine.state
    const loop = (time: number) => {
      const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.035) : 0
      lastTime = time

      if (stateRef.current.mode === 'game') {
        const dir = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)
        if (dir !== 0) mouseX = engine.paddleX + PADDLE_W / 2 + dir * PADDLE_SPEED * dt
        if (engine.state === 'playing') engine.update(dt, mouseX - PADDLE_W / 2)
        else engine.update(0, mouseX - PADDLE_W / 2)
        if (engine.state !== lastGameState) {
          lastGameState = engine.state
          setGameState(engine.state)
          if (engine.state === 'won' || engine.state === 'lost') {
            if (document.pointerLockElement === canvas) document.exitPointerLock()
          }
        }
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
      delete (window as any).__bb_playAgain
      delete (window as any).__bb_setGrid
      delete (window as any).__bb_undo
      delete (window as any).__bb_redo
      delete (window as any).__bb_setLives
      delete (window as any).__bb_setSpeed
      delete (window as any).__bb_save
      delete (window as any).__bb_load
    }
  }, [])

  useEffect(() => {
    if (!dropdownOpen) return
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest?.('.tb-dropdown, .tb-select')) setDropdownOpen(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [dropdownOpen])

  const tools: { key: EditorTool; label: string }[] = [
    { key: 'pen', label: 'Pen' },
    { key: 'solid', label: 'Solid' },
    { key: 'eraser', label: 'Eraser' },
  ]

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas ref={canvasRef} style={{ touchAction: 'none', cursor: mode === 'editor' || (mode === 'game' && gameState !== 'playing') ? 'crosshair' : 'none' }} />
      {(mode === 'editor' || (mode === 'game' && gameState !== 'playing')) && (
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
              <button
                className={`tb-btn${drawMode === 'free' ? ' active' : ''}`}
                onClick={() => setDrawMode('free')}
              >Free</button>
              <button
                className={`tb-btn${drawMode === 'area' ? ' active' : ''}`}
                onClick={() => setDrawMode('area')}
              >Area</button>
              <span className="tb-sep" />
              <label className="tb-label" title="Press +/- to adjust">R:{radius}</label>
              <input
                type="range" min={0} max={10} value={radius}
                className="tb-range"
                onChange={e => setRadius(Number(e.target.value))}
              />
              <span className="tb-sep" />
              <button className="tb-btn" onClick={() => (window as any).__bb_undo?.()}>Undo</button>
              <button className="tb-btn" onClick={() => (window as any).__bb_redo?.()}>Redo</button>
              <span className="tb-sep" />
              <div style={{ position: 'relative' }}>
                <div className="tb-select" onClick={() => setDropdownOpen(!dropdownOpen)}>
                  {preset} &#9662;
                </div>
                {dropdownOpen && (
                  <div className="tb-dropdown">
                    {presetNames.map(n => (
                      <div key={n} className={`tb-dropdown-item${preset === n ? ' active' : ''}`}
                        onClick={() => { setPreset(n); setDropdownOpen(false); (window as any).__bb_setGrid?.(n) }}
                      >{n}</div>
                    ))}
                    {Object.keys(customPresets).length > 0 && <div className="tb-dropdown-sep" />}
                    {Object.keys(customPresets).map(n => (
                      <div key={n} className={`tb-dropdown-item${preset === n ? ' active' : ''}`}
                        onClick={() => { setPreset(n); setDropdownOpen(false); (window as any).__bb_setGrid?.(n) }}
                      >
                        {n}
                        <span className="delete-btn" onClick={e => {
                          e.stopPropagation()
                          const next = { ...customPresets }
                          delete next[n]
                          setCustomPresets(next)
                          localStorage.setItem('bb_custom_presets', JSON.stringify(next))
                        }}>x</span>
                      </div>
                    ))}
                    <div className="tb-dropdown-sep" />
                    <div className="tb-dropdown-item" onClick={() => {
                      setDropdownOpen(false)
                      setSaveName('')
                      setSaveDialog(true)
                    }}>Save as...</div>
                    <div className="tb-dropdown-item" onClick={() => {
                      setDropdownOpen(false)
                      ;(window as any).__bb_load?.((name: string) => {
                        setCustomPresets(JSON.parse(localStorage.getItem('bb_custom_presets') || '{}'))
                        setPreset(name)
                      })
                    }}>Load file...</div>
                  </div>
                )}
              </div>
              <span className="tb-sep" />
              <input
                type="range" min={1} max={20} value={lives}
                className="tb-range"
                onChange={e => {
                  const v = Number(e.target.value)
                  setLives(v)
                  ;(window as any).__bb_setLives?.(v)
                }}
              />
              <label className="tb-label">Speed:{speed}</label>
              <input
                type="range" min={100} max={1500} step={50} value={speed}
                className="tb-range"
                onChange={e => {
                  const v = Number(e.target.value)
                  setSpeed(v)
                  ;(window as any).__bb_setSpeed?.(v)
                }}
              />
              <span className="tb-sep" />
              <button className="tb-btn play-btn" onClick={() => (window as any).__bb_startGame?.()}>
                Play
              </button>
            </>
          ) : (
            <>
              <button className="tb-btn" onClick={() => (window as any).__bb_backToEditor?.()}>
                Back to Editor
              </button>
              <button className="tb-btn play-btn" onClick={() => (window as any).__bb_playAgain?.()}>
                Play Again
              </button>
            </>
          )}
        </div>
      )}
      {mode === 'editor' && (
        <div className="shortcut-hint">
          Ctrl+Z undo / Ctrl+Shift+Z redo / +/- radius
        </div>
      )}
      {saveDialog && (
        <div className="dialog-overlay" onClick={() => setSaveDialog(false)}>
          <div className="dialog" onClick={e => e.stopPropagation()}>
            <div className="dialog-title">Save Map</div>
            <input
              className="dialog-input"
              placeholder="Map name"
              value={saveName}
              autoFocus
              onChange={e => setSaveName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && saveName.trim()) {
                  const n = saveName.trim()
                  ;(window as any).__bb_save?.(n)
                  setCustomPresets(JSON.parse(localStorage.getItem('bb_custom_presets') || '{}'))
                  setPreset(n)
                  setSaveDialog(false)
                }
                if (e.key === 'Escape') setSaveDialog(false)
              }}
            />
            <div className="dialog-actions">
              <button className="tb-btn" onClick={() => setSaveDialog(false)}>Cancel</button>
              <button className="tb-btn play-btn" onClick={() => {
                if (!saveName.trim()) return
                const n = saveName.trim()
                ;(window as any).__bb_save?.(n)
                setCustomPresets(JSON.parse(localStorage.getItem('bb_custom_presets') || '{}'))
                setPreset(n)
                setSaveDialog(false)
              }}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
