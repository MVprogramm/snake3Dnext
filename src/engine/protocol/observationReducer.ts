import type { ObservationRecord, ObservationState } from './observationJournal'

const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

// Apply recorded facts without running gameplay, randomness or command handlers.
export function applyObservation(previousState: ObservationState | null, record: ObservationRecord): ObservationState {
  const state = { ...copy(previousState), ...copy(record.changes) } as ObservationState
  if (record.bodyShift) {
    if (!previousState) throw new Error('Body shift requires an initial observation')
    state.body = [[...record.bodyShift], ...previousState.body.slice(0, -1).map(cell => [...cell])]
  }
  return state
}
