import type { ObservationJournal, ObservationState } from '../protocol/observationJournal'
import { applyObservation } from '../protocol/observationReducer'
import { assessSpace, type SpaceAssessment } from './spaceAssessment'

export type BasicAnalysis = {
  version: 2
  status: 'completed' | 'unavailable'
  reason?: string
  foodEaten: number
  confirmedCells: number | null
  unverifiedTransitions: number
  lifeLossEvents: number
  livesLost: number
  activeMs: number
  pendingStep: boolean
  configuredFood: number | null
  foodTargetMatches: boolean | null
  spaceScore: number | null
  spaceMeasurements: number
  segments: { food: number; confirmedCells: number | null; activeMs: number; space: SpaceAssessment }[]
}

const vector = (value: unknown, length: number): value is number[] =>
  Array.isArray(value) && value.length === length && value.every(Number.isInteger)
const sameCell = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1]

export function analyzeObservation(journal: ObservationJournal): BasicAnalysis {
  const result: BasicAnalysis = { version: 2, status: 'completed', foodEaten: 0,
    confirmedCells: 0, unverifiedTransitions: 0, lifeLossEvents: 0, livesLost: 0,
    activeMs: 0, pendingStep: false, configuredFood: null, foodTargetMatches: null,
    spaceScore: null, spaceMeasurements: 0, segments: [] }
  const unavailable = (reason: string): BasicAnalysis => ({ ...result, status: 'unavailable',
    reason, confirmedCells: null, foodTargetMatches: null })
  if (journal?.version !== 1 || !Array.isArray(journal.records) || journal.records.length === 0) {
    return unavailable('Журнал отсутствует или имеет неподдерживаемый формат')
  }
  if (!['completed', 'game_over', 'won'].includes(journal.status)) return unavailable('Уровень ещё не завершён')
  let state: ObservationState | null = null
  let cells = 0, lastFoodCells = 0, lastFoodTime = 0, lastFoodIssues = 0
  let lastFrame = -1, lastElapsed = -1, lastActive = -1, lastLegacy = -1
  const foodEvents = new Set<number>(), lossEvents = new Set<number>()
  for (const [index, record] of journal.records.entries()) {
    if (!record || record.seq !== index || typeof record.phase !== 'string' ||
        !record.changes || typeof record.changes !== 'object' || Array.isArray(record.changes) ||
        !Number.isInteger(record.frame) || record.frame < 0 || record.frame < lastFrame ||
        !Number.isInteger(record.legacyIndex) || record.legacyIndex < 0 || record.legacyIndex < lastLegacy ||
        !Number.isFinite(record.activeMs) || record.activeMs < 0 || record.activeMs < lastActive ||
        !Number.isFinite(record.elapsedMs) || record.elapsedMs < 0 || record.elapsedMs < lastElapsed) {
      return unavailable(`Нарушен порядок или формат записи ${index}`)
    }
    if (index === 0 && (record.phase !== 'initial' || !record.changes.head || !record.changes.body)) {
      return unavailable('Нет исходного снимка')
    }
    if (record.bodyShift !== undefined && (!state || !vector(record.bodyShift, 2))) return unavailable(`Некорректный сдвиг тела ${index}`)
    const previous = state
    state = applyObservation(state, record)
    if (!vector(state.head, 4) || !Array.isArray(state.body) || state.body.length === 0 || !state.body.every(cell => vector(cell, 2)) ||
        (state.pending !== null && !vector(state.pending, 4)) || !Number.isInteger(state.lives)) {
      return unavailable(`Неполное состояние в записи ${index}`)
    }
    if (index === 0) lastFoodTime = record.activeMs
    if (previous && !sameCell(previous.head, state.head)) {
      // A committed head position must match the previously recorded target.
      // Do not count bodyShift or an uncompleted final pending target as a move.
      if (previous.pending && sameCell(previous.pending, state.head) &&
          Math.abs(state.head[0] - previous.head[0]) + Math.abs(state.head[1] - previous.head[1]) === 1) cells++
      else result.unverifiedTransitions++
    }
    if (previous) result.livesLost += Math.max(0, previous.lives - state.lives)
    if (record.phase === 'event:life lost') lossEvents.add(record.legacyIndex)
    if (record.phase === 'event:food eaten' && !foodEvents.has(record.legacyIndex)) {
      foodEvents.add(record.legacyIndex)
      result.segments.push({ food: foodEvents.size,
        confirmedCells: result.unverifiedTransitions === lastFoodIssues ? cells - lastFoodCells : null,
        activeMs: record.activeMs - lastFoodTime, space: assessSpace(journal.configuration, state) })
      lastFoodCells = cells; lastFoodTime = record.activeMs; lastFoodIssues = result.unverifiedTransitions
    }
    lastFrame = record.frame; lastElapsed = record.elapsedMs
    lastActive = record.activeMs; lastLegacy = record.legacyIndex
  }
  result.foodEaten = foodEvents.size
  const spaceScores = result.segments.flatMap(segment => segment.space.score === null ? [] : [segment.space.score])
  result.spaceMeasurements = spaceScores.length
  result.spaceScore = spaceScores.length ? spaceScores.reduce((sum, value) => sum + value, 0) / spaceScores.length : null
  result.confirmedCells = result.unverifiedTransitions ? null : cells
  result.lifeLossEvents = lossEvents.size
  result.activeMs = lastActive - journal.records[0].activeMs
  result.pendingStep = Boolean(state?.pending)
  const configuration = journal.configuration as { level?: { food?: unknown } } | null
  const target = Number(configuration?.level?.food)
  result.configuredFood = Number.isInteger(target) && target > 0 ? target : null
  if (journal.status !== 'game_over' && result.configuredFood !== null) {
    result.foodTargetMatches = result.foodEaten === result.configuredFood
  }
  return result
}
