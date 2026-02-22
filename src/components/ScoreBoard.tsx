import { PATTERN_OPTIONS, POWER_UP_CONFIG } from '../constants'
import type {
  ActivePowerUp,
  BrickPatternName,
  Difficulty,
  GameStatus,
} from '../types'

interface ScoreBoardProps {
  score: number
  combo: number
  multiplier: number
  bricksRemaining: number
  ballsInPlay: number
  difficulty: Difficulty
  pattern: BrickPatternName
  status: GameStatus
  activePowerUps: ActivePowerUp[]
}

const formatSeconds = (milliseconds: number): string => {
  return `${(milliseconds / 1000).toFixed(1)}s`
}

const patternLabelMap = new Map(PATTERN_OPTIONS.map((patternOption) => [patternOption.value, patternOption.label]))

export function ScoreBoard({
  score,
  combo,
  multiplier,
  bricksRemaining,
  ballsInPlay,
  difficulty,
  pattern,
  status,
  activePowerUps,
}: ScoreBoardProps) {
  const hasActivePowerUps = activePowerUps.length > 0

  return (
    <section className="panel scoreboard" aria-live="polite" aria-label="Game stats">
      <h2 className="panel__title">Scoreboard</h2>

      <div className="scoreboard__metrics">
        <article className="metric">
          <span className="metric__label">Score</span>
          <strong className="metric__value">{score}</strong>
        </article>
        <article className="metric">
          <span className="metric__label">Combo</span>
          <strong className="metric__value">x{Math.max(combo, 1)}</strong>
        </article>
        <article className="metric">
          <span className="metric__label">Multiplier</span>
          <strong className="metric__value">{multiplier}x</strong>
        </article>
        <article className="metric">
          <span className="metric__label">Bricks Left</span>
          <strong className="metric__value">{bricksRemaining}</strong>
        </article>
      </div>

      <dl className="scoreboard__details">
        <div>
          <dt>Difficulty</dt>
          <dd>{difficulty}</dd>
        </div>
        <div>
          <dt>Pattern</dt>
          <dd>{patternLabelMap.get(pattern) ?? pattern}</dd>
        </div>
        <div>
          <dt>State</dt>
          <dd>{status}</dd>
        </div>
        <div>
          <dt>Balls</dt>
          <dd>{ballsInPlay}</dd>
        </div>
      </dl>

      <div className="scoreboard__powerups">
        <h3 className="scoreboard__subhead">Active Power-Ups</h3>

        {hasActivePowerUps ? (
          <ul className="powerup-list">
            {activePowerUps.map((powerUp) => (
              <li key={powerUp.type} className="powerup-list__item">
                <span
                  className="powerup-list__dot"
                  style={{ backgroundColor: POWER_UP_CONFIG[powerUp.type].color }}
                />
                <span className="powerup-list__name">{POWER_UP_CONFIG[powerUp.type].label}</span>
                <span className="powerup-list__time">{formatSeconds(powerUp.remainingMs)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="scoreboard__empty">Catch falling tiles to activate power-ups.</p>
        )}
      </div>
    </section>
  )
}
