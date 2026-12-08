import { Protocol } from '../types/protocolTypes'
import { getSupabaseClient } from './supabaseClient'
import levels from '../engine/levels/levels.json'
import { isTrainingMode } from '../engine/training/trainingMode'
import { getObservationSnapshot, type ObservationJournal } from '../engine/protocol/observationJournal'

export type GameSessionStatus = 'completed' | 'game_over' | 'won'

export type SaveGameSessionParams = {
  levelNumber: number
  status: GameSessionStatus
  finishReason?: string
  score: number
  maxScore: number
  protocol: Protocol
}

export type GameSessionSummary = {
  id: string
  levelNumber: number
  gameMode: 'classic' | 'training'
  status: GameSessionStatus
  finishReason: string | null
  score: number
  maxScore: number
  appleTimeOverrunAvg: number | null
  appleTimeOverrunCount: number
  lastAppleEfficiency: {
    playerMs: number | null
    idealMs: number | null
    overrun: number | null
    initialRouteCells: number | null
    remainingCells: number | null
    speed: number | null
    reroutes: number | null
  } | null
  createdAt: string
}

function parseProtocolFields(value: string | number): Record<string, string> {
  if (typeof value === 'number') return {}

  return Object.fromEntries(
    value
      .split(';')
      .map((part) => part.split(':', 2))
      .filter(([key, fieldValue]) => key && fieldValue !== undefined),
  )
}

function parseNumberField(fields: Record<string, string>, key: string): number | null {
  const rawValue = fields[key]
  if (!rawValue || rawValue === 'null') return null

  const value = Number(rawValue)

  return Number.isFinite(value) ? value : null
}

function parseOverrun(value: string | number): number | null {
  const overrun = parseNumberField(parseProtocolFields(value), 'overrun')

  return overrun
}

function getLevelProtocolBounds(protocol: Protocol, levelNumber: number) {
  for (let index = protocol.length - 1; index >= 0; index -= 1) {
    const event = protocol[index]

    if (event.name === 'start level' && Number(event.value) === levelNumber) {
      const nextLevel = protocol.findIndex(
        (item, position) => position > index && item.name === 'start level',
      )
      return { start: index, end: nextLevel === -1 ? protocol.length : nextLevel }
    }
  }

  return { start: 0, end: protocol.length }
}

function getLevelProtocolSlice(protocol: Protocol, levelNumber: number): Protocol {
  const { start, end } = getLevelProtocolBounds(protocol, levelNumber)
  return protocol.slice(start, end)
}

function getLastAppleEfficiency(protocol: Protocol): GameSessionSummary['lastAppleEfficiency'] {
  const event = protocol.findLast((item) => item.name === 'apple time efficiency')
  if (!event) return null

  const fields = parseProtocolFields(event.value)

  return {
    playerMs: parseNumberField(fields, 'playerMs'),
    idealMs: parseNumberField(fields, 'idealMs'),
    overrun: parseNumberField(fields, 'overrun'),
    initialRouteCells: parseNumberField(fields, 'initialRouteCells'),
    remainingCells: parseNumberField(fields, 'remainingCells'),
    speed: parseNumberField(fields, 'speed'),
    reroutes: parseNumberField(fields, 'reroutes'),
  }
}

function getAppleTimeOverrunAverage(protocol: Protocol): {
  average: number | null
  count: number
} {
  const values = protocol
    .filter((event) => event.name === 'apple time efficiency')
    .map((event) => parseOverrun(event.value))
    .filter((value): value is number => value !== null)

  if (values.length === 0) {
    return { average: null, count: 0 }
  }

  return {
    average: values.reduce((sum, value) => sum + value, 0) / values.length,
    count: values.length,
  }
}

function getLevelBonusValue(levelNumber: number, type: string): number {
  const level = levels[levelNumber - 1]
  const bonus = level?.bonuses.find((item) => item.type === type)
  const value = Number(bonus?.value)

  return Number.isFinite(value) ? value : 0
}

function getLevelScoreFromProtocol(
  protocol: Protocol,
  levelNumber: number,
  fallbackScore: number,
): number {
  const levelProtocol = getLevelProtocolSlice(protocol, levelNumber)
  let score = 0
  let pendingFoodScore: number | null = null

  levelProtocol.forEach((event) => {
    if (event.name === 'bonus doubleScoresFood') {
      const eventScore = Number(event.value)
      pendingFoodScore = Number.isFinite(eventScore) ? eventScore : 2
      return
    }

    if (event.name === 'food eaten') {
      score += pendingFoodScore ?? 1
      pendingFoodScore = null
      return
    }

    if (
      event.name === 'bonus' &&
      typeof event.value === 'string' &&
      event.value.trim().startsWith('addExtraScores')
    ) {
      score += getLevelBonusValue(levelNumber, 'addExtraScores')
    }
  })

  return score > 0 || levelProtocol.some((event) => event.name === 'food eaten')
    ? score
    : fallbackScore
}

export async function saveGameSession(
  params: SaveGameSessionParams,
): Promise<void> {
  // Capture before any await: the live protocol continues into the next level.
  // Keep the cumulative history, but exclude events after the requested level.
  const { start, end } = getLevelProtocolBounds(params.protocol, params.levelNumber)
  const snapshot = {
    ...params,
    protocol: params.protocol.slice(0, end).map(event => ({ ...event })),
  }
  const gameMode = isTrainingMode() ? 'training' : 'classic'
  const candidate = getObservationSnapshot()
  // A newer active level or stale local journal must never attach to this result.
  const observation = candidate?.level === snapshot.levelNumber &&
    candidate.legacyStartIndex === start && candidate.status === snapshot.status
    ? candidate : null
  const supabase = getSupabaseClient()
  if (!supabase) return

  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError || !userData.user) return

  const levelProtocol = getLevelProtocolSlice(snapshot.protocol, snapshot.levelNumber)
  const overrun = getAppleTimeOverrunAverage(levelProtocol)
  const score = getLevelScoreFromProtocol(
    snapshot.protocol,
    snapshot.levelNumber,
    snapshot.score,
  )
  const row = {
    user_id: userData.user.id,
    level_number: snapshot.levelNumber,
    game_mode: gameMode,
    status: snapshot.status,
    finish_reason: snapshot.finishReason ?? null,
    score,
    max_score: snapshot.maxScore,
    apple_time_overrun_avg: overrun.average,
    apple_time_overrun_count: overrun.count,
    protocol: snapshot.protocol,
  }
  let error
  if (observation) {
    const result = await supabase.from('game_sessions').upsert({
      ...row,
      client_attempt_id: observation.id,
      observation_protocol: observation,
    }, { onConflict: 'user_id,client_attempt_id' })
    error = result.error
    // Rollout compatibility: older schemas can still save the legacy result.
    // Never retry ambiguous transport errors: that could duplicate a committed row.
    if (error && (error.code === 'PGRST204' || error.code === '42703') &&
        /client_attempt_id|observation_protocol/.test(error.message)) {
      console.warn('Observation migration is missing; saving the legacy result only. The journal remains in local storage.')
      const fallback = await supabase.from('game_sessions').insert(row)
      error = fallback.error
    }
  } else {
    const result = await supabase.from('game_sessions').insert(row)
    error = result.error
  }

  if (error) {
    console.error('Failed to save game session to Supabase:', error.message)
  }
}

// Load the potentially large journal only for a selected session, not every history row.
export async function getGameSessionObservation(sessionId: string): Promise<{
  observation: ObservationJournal | null
  error?: string
}> {
  const supabase = getSupabaseClient()
  if (!supabase) return { observation: null, error: 'Supabase is not configured' }
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) return { observation: null, error: userError.message }
  if (!userData.user) return { observation: null, error: 'Authentication required' }
  const { data, error } = await supabase.from('game_sessions')
    .select('observation_protocol').eq('id', sessionId)
    .eq('user_id', userData.user.id).maybeSingle()
  if (error) return { observation: null, error: error.message }
  const journal = data?.observation_protocol
  if (journal == null) return { observation: null }
  if (journal.version !== 1 || !Array.isArray(journal.records) || typeof journal.id !== 'string') {
    return { observation: null, error: 'Unsupported observation journal format' }
  }
  return { observation: journal as ObservationJournal }
}

export async function listGameSessions(limit = 8): Promise<{
  sessions: GameSessionSummary[]
  error?: string
}> {
  const supabase = getSupabaseClient()
  if (!supabase) return { sessions: [], error: 'Supabase is not configured' }

  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) return { sessions: [], error: userError.message }
  if (!userData.user) return { sessions: [] }

  const { data, error } = await supabase
    .from('game_sessions')
    .select(
      'id, level_number, game_mode, status, finish_reason, score, max_score, apple_time_overrun_avg, apple_time_overrun_count, protocol, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) return { sessions: [], error: error.message }

  return {
    sessions: (data ?? []).map((item) => ({
      id: item.id,
      levelNumber: item.level_number,
      gameMode: item.game_mode,
      status: item.status,
      finishReason: item.finish_reason,
      score: getLevelScoreFromProtocol(
        item.protocol as Protocol,
        item.level_number,
        item.score,
      ),
      maxScore: item.max_score,
      appleTimeOverrunAvg:
        item.apple_time_overrun_avg === null ? null : Number(item.apple_time_overrun_avg),
      appleTimeOverrunCount: item.apple_time_overrun_count,
      lastAppleEfficiency: getLastAppleEfficiency(
        getLevelProtocolSlice(item.protocol as Protocol, item.level_number),
      ),
      createdAt: item.created_at,
    })),
  }
}
