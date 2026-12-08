import levels from '../levels/levels.json'
import arena from '../field/arena.json'
import { getCurrentLevel } from '../levels/currentLevel'
import { getSnakeBodyCoord, getSnakeHeadParams } from '../snake/snake'
import { getSnakeStepSnapshot } from '../snake/snakeStepPhase'
import { getAllObstacles } from '../obstacles/getAllObstacles'
import { getMovingHighlightedCells } from '../obstacles/highlightedObstacleCells'
import { getFoodCoord } from '../food/food'
import { getCurrentFoodNumber } from '../food/currentFoodNumber'
import { getStep } from '../time/timerStepPerLevel'
import { checkTimerWorking } from '../time/isTimer'
import { getTimer } from '../time/timer'
import { checkPause } from '../events/pauseEvent'
import { getLives } from '../lives/lives'
import { getScores } from '../scores/scores'
import { getBonusCoord } from '../bonuses/bonus'
import { getBonusParams } from '../bonuses/bonusParams'
import { getBonusAvailability } from '../bonuses/bonusAvailableState'
import { getStopsGrowing } from '../bonuses/bonusSnakeStopsGrowing'
import { getBreaksObstacles } from '../bonuses/bonusSnakeBreaksObstacles'
import { getCrossesBorders } from '../bonuses/bonusSnakeCrossesBorders'
import { getDoubleScoresFood } from '../bonuses/bonusDoubleScoresFood'
import { isTrainingMode } from '../training/trainingMode'
import { getProtocol } from './protocol'
import { isObservationRecording, recordObservation, startObservation } from './observationJournal'

export function observeWorld(phase: string): void {
  if (!isObservationRecording()) return
  const head = getSnakeHeadParams()
  if (!head) return
  const obstacles = getAllObstacles()
  const bonus = getBonusParams()
  const step = getSnakeStepSnapshot()
  recordObservation({
    head: [head.snakeHeadCoordX, head.snakeHeadCoordY, head.snakeHeadStepX, head.snakeHeadStepY],
    body: getSnakeBodyCoord(), pending: step.pending, queue: step.queue,
    speed: getStep(), running: checkTimerWorking(), paused: checkPause(),
    food: getFoodCoord() ?? [], foodNumber: getCurrentFoodNumber(),
    obstacles: { x: obstacles.xCoord, y: obstacles.yCoord, fixed: obstacles.fixCoord,
      dx: obstacles.xStep, dy: obstacles.yStep },
    occupied: { x: getMovingHighlightedCells('x'), y: getMovingHighlightedCells('y') },
    bonus: { type: bonus?.type ?? null, value: bonus?.value ?? null,
      cell: getBonusCoord() ?? null, available: getBonusAvailability(),
      effects: [getStopsGrowing(), getBreaksObstacles(), getCrossesBorders(), getDoubleScoresFood()] },
    lives: getLives(), score: getScores(),
  }, phase, getTimer(), getProtocol().length - 1)
}

export function startWorldObservation(): void {
  const level = getCurrentLevel()
  startObservation(level, getProtocol().findLastIndex(event => event.name === 'start level'),
    { recorder: 'world-observation-1', level: levels[level - 1], arena,
      mode: isTrainingMode() ? 'training' : 'classic' })
  observeWorld('initial')
}
