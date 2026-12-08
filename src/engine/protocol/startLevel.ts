/**
 * @module startLevel.ts Запуск текущего уровня
 *    @function startLevel Выполняет все процедуры по настройкам уровня
 */
import { levelNotCompleted } from "../levels/isLevelComplete";
import { getField, getFieldRows } from "../field/fieldPerLevel";
import setFood from "../food/setFood";
import setSnakeStartEvent from "../events/setSnakeStartEvent";
import setObstacleEvent from "../events/setObstacleEvent";
import { obstacleSpeedReset } from "../obstacles/obstacleSpeed";
import { removeBonus } from "../bonuses/bonusAvailableState";
import { catchBonus } from "../bonuses/bonusCatchingState";
import { clearStoppedSnakeDirection, clearContactDirection } from "../snake/snake";
import { clearPendingSnakeHead } from "../snake/snakeStepPhase";
import { resetHighlightedObstacleCells } from '../obstacles/highlightedObstacleCells';
import { resetExtraTimeBonusProbabilityLaunch } from "../bonuses/extraTimeBonusProbability";
import { resetExtraLifeBonusProbabilityLaunch } from "../bonuses/extraLifeBonusProbability";
import { resetStopsGrowingBonusProbabilityLaunch } from "../bonuses/snakeStopsGrowingBonusProbability";
import { closeSnakeMouthOnly } from "../../animations/snakeAnimation/headAnimations/foodEatenAnimation";
import { stopTimer } from "../time/isTimer";
import { resetNewMoveDirection } from "../events/changeDirectionEvent";
import { startWorldObservation } from './observeWorld';
/**
 * Запускает текущий уровень игры
 * @description
 * 1. Объявляет уровень незавершенным
 * 2. Помещает змейку, которая на старте не имеет тела, в центр поля
 * 3. Генерирует координаты препятствий и первой еды
 */
function startLevel(): void {
  levelNotCompleted();
  stopTimer();
  resetNewMoveDirection();
  clearStoppedSnakeDirection();
  clearContactDirection();
  clearPendingSnakeHead();
  resetHighlightedObstacleCells();
  closeSnakeMouthOnly();
  setSnakeStartEvent([
    Math.floor(getField() / 2) + 1,
    Math.floor(getFieldRows() / 2) + 1,
  ]);
  setObstacleEvent();
  setFood(1);
  obstacleSpeedReset();
  catchBonus(false);
  removeBonus();
  resetExtraTimeBonusProbabilityLaunch();
  resetExtraLifeBonusProbabilityLaunch();
  resetStopsGrowingBonusProbabilityLaunch();
  startWorldObservation();
}

export default startLevel;
