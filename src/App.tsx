import { useCallback, useState } from 'react'
import './App.css'
import { Controls } from './components/Controls'
import { Game } from './components/Game'
import { ScoreBoard } from './components/ScoreBoard'
import type { BrickPatternName, Difficulty, GameHud, GameStatus } from './types'

const initialHud: GameHud = {
  score: 0,
  combo: 0,
  multiplier: 1,
  bricksRemaining: 0,
  ballsInPlay: 1,
  activePowerUps: [],
}

function App() {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const [pattern, setPattern] = useState<BrickPatternName>('classic')
  const [status, setStatus] = useState<GameStatus>('menu')
  const [resetNonce, setResetNonce] = useState(0)
  const [hud, setHud] = useState<GameHud>(initialHud)

  const handlePrimaryAction = useCallback(() => {
    setStatus((current) => {
      if (current === 'playing') {
        return 'paused'
      }

      if (current === 'gameOver') {
        setResetNonce((value) => value + 1)
      }

      return 'playing'
    })
  }, [])

  const handleReset = useCallback(() => {
    setStatus('menu')
    setResetNonce((value) => value + 1)
    setHud(initialHud)
  }, [])

  const handleDifficultyChange = useCallback((nextDifficulty: Difficulty) => {
    setDifficulty(nextDifficulty)
    setStatus('menu')
    setResetNonce((value) => value + 1)
    setHud(initialHud)
  }, [])

  const handlePatternChange = useCallback((nextPattern: BrickPatternName) => {
    setPattern(nextPattern)
    setStatus('menu')
    setResetNonce((value) => value + 1)
    setHud(initialHud)
  }, [])

  const handleStatusChange = useCallback((nextStatus: GameStatus) => {
    setStatus(nextStatus)
  }, [])

  const handleHudUpdate = useCallback((nextHud: GameHud) => {
    setHud(nextHud)
  }, [])

  return (
    <div className="app">
      <header className="app__header">
        <h1>Brick Breaker Studio</h1>
        <p>Minimal canvas gameplay with configurable difficulty, layouts, and power-up effects.</p>
      </header>

      <div className="app__layout">
        <aside className="app__sidebar">
          <Controls
            difficulty={difficulty}
            pattern={pattern}
            status={status}
            onDifficultyChange={handleDifficultyChange}
            onPatternChange={handlePatternChange}
            onPrimaryAction={handlePrimaryAction}
            onReset={handleReset}
          />

          <ScoreBoard
            score={hud.score}
            combo={hud.combo}
            multiplier={hud.multiplier}
            bricksRemaining={hud.bricksRemaining}
            ballsInPlay={hud.ballsInPlay}
            difficulty={difficulty}
            pattern={pattern}
            status={status}
            activePowerUps={hud.activePowerUps}
          />
        </aside>

        <main className="app__main">
          <Game
            difficulty={difficulty}
            pattern={pattern}
            status={status}
            resetNonce={resetNonce}
            onStatusChange={handleStatusChange}
            onHudUpdate={handleHudUpdate}
          />
        </main>
      </div>
    </div>
  )
}

export default App
