import { DIFFICULTY_OPTIONS, PATTERN_OPTIONS } from '../constants'
import type { BrickPatternName, Difficulty, GameStatus } from '../types'

interface ControlsProps {
  difficulty: Difficulty
  pattern: BrickPatternName
  status: GameStatus
  onDifficultyChange: (difficulty: Difficulty) => void
  onPatternChange: (pattern: BrickPatternName) => void
  onPrimaryAction: () => void
  onReset: () => void
}

const primaryLabelByState: Record<GameStatus, string> = {
  menu: 'Start',
  playing: 'Pause',
  paused: 'Resume',
  gameOver: 'Start New',
}

export function Controls({
  difficulty,
  pattern,
  status,
  onDifficultyChange,
  onPatternChange,
  onPrimaryAction,
  onReset,
}: ControlsProps) {
  return (
    <section className="panel controls" aria-label="Game controls">
      <h2 className="panel__title">Controls</h2>

      <label className="field">
        <span className="field__label">Difficulty</span>
        <select
          className="field__input"
          value={difficulty}
          onChange={(event) => onDifficultyChange(event.target.value as Difficulty)}
        >
          {DIFFICULTY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="field__label">Brick Pattern</span>
        <select
          className="field__input"
          value={pattern}
          onChange={(event) => onPatternChange(event.target.value as BrickPatternName)}
        >
          {PATTERN_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <div className="controls__actions">
        <button type="button" className="button button--primary" onClick={onPrimaryAction}>
          {primaryLabelByState[status]}
        </button>
        <button type="button" className="button button--ghost" onClick={onReset}>
          Reset
        </button>
      </div>
    </section>
  )
}
