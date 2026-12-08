import { analyzeObservation, type BasicAnalysis } from '../analysis/analyzeObservation'
export { applyObservation } from './observationReducer'
// Passive recording only. This module must never write to the gameplay protocol.
export type ObservationState = {
  head: number[]
  body: number[][]
  pending: number[] | null
  queue: number[][]
  speed: number
  running: boolean
  paused: boolean
  food: number[]
  foodNumber: number
  obstacles: { x: number[][]; y: number[][]; fixed: number[][]; dx: number[]; dy: number[] }
  occupied: { x: number[][]; y: number[][] }
  bonus: { type: string | null; value: number | string | null; cell: number[] | null; available: boolean; effects: boolean[] }
  lives: number
  score: number
}

export type ObservationRecord = {
  seq: number
  frame: number
  elapsedMs: number
  activeMs: number
  phase: string
  legacyIndex: number
  changes: Partial<ObservationState>
  bodyShift?: number[]
}

export type ObservationJournal = {
  version: 1
  id: string
  level: number
  legacyStartIndex: number
  configuration: unknown
  status: 'recording' | 'completed' | 'game_over' | 'won'
  records: ObservationRecord[]
  analysis?: BasicAnalysis
}

export const OBSERVATION_STORAGE_KEY = 'snake3d.observation.v1'
let enabled = true
let current: ObservationJournal | null = null
let previous: ObservationState | null = null
let frame = 0
let elapsedMs = 0
let attempt = 0
const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function createAttemptId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  // getRandomValues is available on many LAN/mobile origins without randomUUID.
  if (globalThis.crypto?.getRandomValues) {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
    return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
  }
  return `${Date.now()}-${++attempt}`
}

export function setObservationEnabled(value: boolean): void {
  enabled = value
  if (!value) { current = null; previous = null }
}

export function isObservationRecording(): boolean {
  return enabled && current !== null && current.status === 'recording'
}

export function beginObservationFrame(delta: number): void {
  if (!enabled || !current || current.status !== 'recording') return
  frame++
  if (Number.isFinite(delta) && delta > 0) elapsedMs += delta * 1000
}

export function startObservation(level: number, legacyStartIndex: number, configuration: unknown): void {
  if (!enabled) return
  // Do not consume Math.random(): its sequence belongs to gameplay generation.
  const id = createAttemptId()
  current = { version: 1, id, level, legacyStartIndex,
    configuration: copy(configuration), status: 'recording', records: [] }
  previous = null
  frame = 0
  elapsedMs = 0
}

export function recordObservation(state: ObservationState, phase: string, activeMs: number, legacyIndex: number): void {
  if (!enabled || !current || current.status !== 'recording') return
  const changes: Partial<ObservationState> = {}
  for (const key of Object.keys(state) as (keyof ObservationState)[]) {
    if (!previous || !equal(state[key], previous[key])) Object.assign(changes, { [key]: copy(state[key]) })
  }
  if (Object.keys(changes).length === 0) return
  const record: ObservationRecord = { seq: current.records.length, frame, elapsedMs,
    activeMs, phase, legacyIndex, changes }
  // Most body updates are exactly one cell shift; full replacements cover growth/rollback.
  if (previous && changes.body && state.body.length === previous.body.length &&
      state.body.length > 0 && equal(state.body.slice(1), previous.body.slice(0, -1))) {
    record.bodyShift = [...state.body[0]]
    delete changes.body
  }
  current.records.push(record)
  previous = copy(state)
}

export function getObservationSnapshot(): ObservationJournal | null {
  return current ? copy(current) : null
}

export function finishObservation(status: Exclude<ObservationJournal['status'], 'recording'>): void {
  if (!enabled || !current || current.status !== 'recording') return
  current.status = status
  current.analysis = analyzeObservation(current)
  // Storage failures must not interrupt the game or alter legacy event order.
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(OBSERVATION_STORAGE_KEY, JSON.stringify(current))
  } catch (error) {
    console.warn('Unable to persist observation journal locally:', error)
  }
}

