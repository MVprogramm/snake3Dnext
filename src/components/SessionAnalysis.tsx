import { useState } from 'react'
import { getGameSessionObservation } from '../services/gameSessionRepository'
import { analyzeObservation, type BasicAnalysis } from '../engine/analysis/analyzeObservation'

export default function SessionAnalysis({ sessionId }: { sessionId: string }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [analysis, setAnalysis] = useState<BasicAnalysis | null>(null)
  const [message, setMessage] = useState('')

  async function toggle() {
    if (open) { setOpen(false); return }
    setOpen(true)
    if (analysis) return
    setLoading(true)
    setMessage('')
    try {
      const result = await getGameSessionObservation(sessionId)
      if (result.error) setMessage('Не удалось загрузить показатели. Закройте и попробуйте ещё раз.')
      else if (!result.observation) setMessage('Для этой сессии журнал не сохранён.')
      else setAnalysis(analyzeObservation(result.observation))
    } catch {
      setMessage('Не удалось загрузить показатели. Закройте и попробуйте ещё раз.')
    } finally {
      setLoading(false)
    }
  }

  return <div className='cabinet-analysis'>
    <button type='button' className='cabinet-analysis-toggle' aria-expanded={open}
      disabled={loading} onClick={toggle}>{open ? 'Скрыть показатели' : 'Показатели'}</button>
    {open && <div aria-live='polite'>
      {loading && <p>Загрузка показателей…</p>}
      {message && <p>{message}</p>}
      {analysis?.status === 'unavailable' && <p>Оценка недоступна: {analysis.reason}</p>}
      {analysis?.status === 'completed' && <>
        <dl className='cabinet-analysis-values'>
          <div><dt>Получено еды</dt><dd>{analysis.foodEaten}</dd></div>
          <div><dt>Пройдено клеток</dt><dd>{analysis.confirmedCells ?? 'Нет точных данных'}</dd></div>
          <div><dt>Потеряно жизней</dt><dd>{analysis.livesLost}</dd></div>
          <div><dt>Контакты с потерей жизни</dt><dd>{analysis.lifeLossEvents}</dd></div>
          <div><dt>Активное время</dt><dd>{(analysis.activeMs / 1000).toFixed(2)} с</dd></div>
          <div><dt>Запас пространства (снимок)</dt><dd>{analysis.spaceScore === null ? 'Нет данных' : `${analysis.spaceScore.toFixed(1)} / 100`}</dd></div>
        </dl>
        {analysis.segments.length > 0 && <>
          <p>Пространство измерено после {analysis.spaceMeasurements} из {analysis.foodEaten} яблок. Это оценка текущего положения, без предсказания движения тела и препятствий.</p>
          <div className='cabinet-analysis-table'>
            <table>
              <caption>Маршрут и пространство после каждого яблока</caption>
              <thead><tr><th>Яблоко</th><th>Путь, клеток</th><th>Время, с</th><th>Доступно клеток</th><th>Проход к хвосту</th></tr></thead>
              <tbody>{analysis.segments.map(segment => <tr key={segment.food}>
                <td>{segment.food}</td><td>{segment.confirmedCells ?? '—'}</td><td>{(segment.activeMs / 1000).toFixed(2)}</td>
                <td>{segment.space.accessibleCells ?? 'Нет данных'}</td>
                <td>{segment.space.tailReachable === null ? segment.space.reason ?? 'Нет данных' : segment.space.tailReachable ? 'Есть' : 'Нет'}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </>}
        {analysis.pendingStep && <p>Последний незавершённый шаг не включён в путь.</p>}
        {analysis.unverifiedTransitions > 0 && <p>Есть перемещения, которые нельзя однозначно подтвердить.</p>}
        {analysis.foodTargetMatches === false && <p>В этой записи уровень завершён после {analysis.foodEaten} яблок при цели {analysis.configuredFood}. Результат требует проверки.</p>}
      </>}
    </div>}
  </div>
}
