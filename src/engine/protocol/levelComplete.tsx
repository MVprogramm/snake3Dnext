/**
 * @module levelComplete.ts Выполняет действия при успешном завершении уровня
 *    @function levelComplete Закрывает текущий уровень и запускает следующий
 */
import { checkTimerWorking, stopTimer } from '../time/isTimer'
import * as LEVEL from '../levels/currentLevel'
import { getMaxLevel } from '../levels/maxLevel'
import { addEvent, getProtocol } from './protocol'
import setLevelEvent from '../events/setInitialLevelOfGame'
import { getScores } from '../scores/scores'
import { getMaxScores } from '../scores/maxScoresPerLevel'
import { setBonuses } from '../bonuses/bonusesPerLevel'
import { useMenuStore } from '../../store/menuStore'
import { saveGameSession } from '../../services/gameSessionRepository'
import { observeWorld } from './observeWorld'
import { finishObservation } from './observationJournal'
/**
 * Отрабатывает успешное завершение текущего уровня игры
 * @description
 *  - увеличивает номер текущего уровня на 1 и ставит игру на паузу
 *  - при победе заносит результат в протокол и останавливает игру
 */
function levelComplete(): void {
  const { toggleModal, selectTitleMenu } = useMenuStore.getState()
  const completedLevel = LEVEL.getCurrentLevel()
  LEVEL.setCurrentLevel(completedLevel + 1)
  if (LEVEL.getCurrentLevel() - getMaxLevel() === 1) {
    stopTimer()
    toggleModal()
    selectTitleMenu('You WIN! Press OK to replay...')
    addEvent({
      name: 'you win',
      value: `your scores: ${getScores()}/${getMaxScores()}`,
    })
    observeWorld('won')
    finishObservation('won')
    const saving = saveGameSession({
      levelNumber: completedLevel,
      status: 'won',
      finishReason: 'all levels completed',
      score: getScores(),
      maxScore: getMaxScores(),
      protocol: getProtocol(),
    })
    localStorage.setItem('protocol', JSON.stringify(getProtocol()))
    // Give the final snapshot a chance to reach the server before unloading.
    void saving.then(
      () => location.reload(),
      error => {
        console.error('Failed to save winning game session:', error)
        location.reload()
      },
    )
  } else {
    if (checkTimerWorking()) stopTimer()
    toggleModal()
    selectTitleMenu(
      `Level ${
        LEVEL.getCurrentLevel() - 1
      } is complete! Congratulation! Well done! It's time to Level ${LEVEL.getCurrentLevel()}`
    )
    observeWorld('level-complete')
    finishObservation('completed')
    void saveGameSession({
      levelNumber: completedLevel,
      status: 'completed',
      finishReason: 'level complete',
      score: getScores(),
      maxScore: getMaxScores(),
      protocol: getProtocol(),
    })
    setBonuses([])
    setLevelEvent(LEVEL.getCurrentLevel())
  }
}

export default levelComplete
