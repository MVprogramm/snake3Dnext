import type { ObservationState } from '../protocol/observationJournal'

export type SpaceAssessment = {
  method: 'snapshot-space-1'
  status: 'available' | 'unavailable'
  reason?: string
  accessibleCells: number | null
  snakeLength: number | null
  score: number | null
  tailReachable: boolean | null
}

type Arena = { columns: number; rows: number; cellSize: number;
  surface: { width: number; depth: number; scaleX: number; scaleY: number; cornerCut: number } }
const cell = (value: unknown): value is number[] => Array.isArray(value) && value.length === 2 && value.every(Number.isInteger)
const key = (value: number[]) => `${value[0]}:${value[1]}`

// Snapshot reachability only: no live engine imports, simulation or future obstacle forecasts.
export function assessSpace(configuration: unknown, state: ObservationState): SpaceAssessment {
  const empty: SpaceAssessment = { method: 'snapshot-space-1', status: 'unavailable',
    accessibleCells: null, snakeLength: null, score: null, tailReachable: null }
  const fail = (reason: string) => ({ ...empty, reason })
  const arena = (configuration as { arena?: Arena } | null)?.arena
  if (!arena || !Number.isInteger(arena.columns) || !Number.isInteger(arena.rows) ||
      arena.columns < 1 || arena.rows < 1 || arena.columns * arena.rows > 10000 || !arena.surface) {
    return fail('Нет поддерживаемой геометрии поля')
  }
  const { width, depth, scaleX, scaleY, cornerCut } = arena.surface
  if (![width, depth, scaleX, scaleY, arena.cellSize].every(value => Number.isFinite(value) && value > 0) ||
      !Number.isFinite(cornerCut) || cornerCut < 0) return fail('Некорректная геометрия поля')
  const playable = (x: number, y: number) => {
    if (x < 1 || y < 1 || x > arena.columns || y > arena.rows) return false
    const insetX = width * scaleX / 2 - (Math.abs(x - (arena.columns + 1) / 2) + .5) * arena.cellSize
    const insetY = depth * scaleY / 2 - (Math.abs(y - (arena.rows + 1) / 2) + .5) * arena.cellSize
    return insetX >= -1e-9 && insetY >= -1e-9 && insetX / scaleX + insetY / scaleY >= cornerCut - 1e-9
  }
  if (!Array.isArray(state.bonus?.effects)) return fail('Нет состояния бонусов')
  if (state.bonus.effects[1] || state.bonus.effects[2]) return fail('Активен бонус прохода через препятствия или границы')
  const obstacleGroups = [state.obstacles?.fixed, state.occupied?.x, state.occupied?.y]
  if (!obstacleGroups.every(group => Array.isArray(group) && group.every(cell))) return fail('Нет снимка занятых клеток')
  if (!Array.isArray(state.head) || state.head.length !== 4 || !state.head.every(Number.isInteger) ||
      !Array.isArray(state.body) || state.body.length < 2 || !state.body.every(cell)) return fail('Нет полного тела змейки')
  const head = state.head.slice(0, 2)
  // The engine shifts the body toward pending before committing the head.
  // Remove the anticipated front instead of treating it as an extra real segment.
  let body: number[][]
  if (key(state.body[0]) === key(head)) body = state.body.slice(0, -1)
  else if (state.pending && key(state.body[0]) === key(state.pending) && key(state.body[1]) === key(head)) body = state.body.slice(1)
  else return fail('Не удалось согласовать голову и тело')
  const obstacles = new Set(obstacleGroups.flat().map(value => key(value!)))
  if (!playable(head[0], head[1]) || obstacles.has(key(head))) return fail('Голова находится вне свободной клетки')
  const blocked = new Set([...obstacles, ...body.slice(1).map(key)])
  const flood = (allowTail: boolean) => {
    const tailKey = key(body[body.length - 1])
    const visited = new Set([key(head)])
    const queue = [head]
    for (let index = 0; index < queue.length; index++) {
      const [x, y] = queue[index]
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = [x + dx, y + dy], id = key(next)
        if (!playable(next[0], next[1]) || visited.has(id) || obstacles.has(id) ||
            (blocked.has(id) && !(allowTail && id === tailKey))) continue
        visited.add(id); queue.push(next)
      }
    }
    return visited
  }
  const accessibleCells = flood(false).size - 1
  return { method: 'snapshot-space-1', status: 'available', accessibleCells,
    snakeLength: body.length, score: Math.min(100, 100 * accessibleCells / (2 * body.length)),
    tailReachable: flood(true).has(key(body[body.length - 1])) }
}
