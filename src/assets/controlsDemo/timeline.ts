export const DEMO_DURATION = 25
export const DEMO_STOP_AT = 22
export const DEMO_PAUSE_START = 15
export const DEMO_PAUSE_END = 18
export const DEMO_APPLE_AT = 10.375
export const SPEED_STAGES = [
  { at: 0, speed: 1 }, { at: 3, speed: 2 },
  { at: 6, speed: 3 }, { at: 9, speed: 4 },
  { at: 12, speed: 5 }, { at: 18.5, speed: 4 },
  { at: 19.25, speed: 3 }, { at: 20, speed: 2 },
  { at: 20.75, speed: 1 }, { at: DEMO_STOP_AT, speed: 0 },
] as const

export const demoPaused = (time: number) => time >= DEMO_PAUSE_START && time < DEMO_PAUSE_END

export function demoSpeedAt(time: number) {
  if (demoPaused(time)) return 0
  return [...SPEED_STAGES].reverse().find(stage => time >= stage.at)?.speed ?? 1
}

function movingDuration(from: number, to: number) {
  return Math.max(0, to - from) - Math.max(0, Math.min(to, DEMO_PAUSE_END) - Math.max(from, DEMO_PAUSE_START))
}

export function demoMotionTime(time: number) {
  return movingDuration(0, Math.min(time, DEMO_STOP_AT))
}

export function routeDistance(time: number) {
  let distance = 0
  for (let i = 0; i < SPEED_STAGES.length; i++) {
    const stage = SPEED_STAGES[i], end = SPEED_STAGES[i + 1]?.at ?? DEMO_DURATION
    if (time <= stage.at) break
    distance += movingDuration(stage.at, Math.min(time, end)) * stage.speed * 20
  }
  return distance
}

// Continue around an enclosed circuit instead of running off the demo field.
const approach = [[70, 210], [360, 210], [360, 90], [500, 90], [500, 210]]
const circuit = [[500, 210], [150, 210], [150, 90], [500, 90], [500, 210]]
const keys = ['\u2192', '\u2191', '\u2190', '\u2193']

function routeSegment(distance: number) {
  const points = distance < 670 ? approach : circuit
  let remaining = distance < 670 ? Math.max(0, distance) : (distance - 670) % 940
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1], [nextX, nextY] = points[i]
    const length = Math.hypot(nextX - x, nextY - y)
    if (remaining < length || i === points.length - 1) return { x, y, nextX, nextY, progress: remaining / length }
    remaining -= length
  }
  throw new Error('Invalid demo route')
}

export function pointAt(distance: number) {
  const { x, y, nextX, nextY, progress } = routeSegment(distance)
  return { x: x + (nextX - x) * progress, y: y + (nextY - y) * progress }
}

function directionAt(time: number) {
  const { x, y, nextX, nextY } = routeSegment(routeDistance(time) + 80 + 1e-7)
  return nextX > x ? keys[0] : nextX < x ? keys[2] : nextY < y ? keys[1] : keys[3]
}

let cues: { at: number; key: string }[] | undefined
export function demoCueAt(time: number) {
  if (!cues) {
    cues = [{ at: 0, key: keys[0] }, { at: DEMO_PAUSE_START, key: 'Space' }, { at: DEMO_PAUSE_END, key: 'Space' }]
    let previousDirection = keys[0]
    for (let frame = 1; frame <= DEMO_DURATION * 60; frame++) {
      const at = frame / 60, direction = directionAt(at)
      if (demoSpeedAt(at) > 0 && direction !== previousDirection) {
        cues.push({ at: at === DEMO_PAUSE_END ? at + .5 : at, key: direction })
        previousDirection = direction
      }
    }
    SPEED_STAGES.slice(1).forEach((stage, index) => {
      const direction = directionAt(stage.at)
      const accelerating = stage.speed > SPEED_STAGES[index].speed
      cues!.push({ at: stage.at, key: accelerating ? direction : keys[(keys.indexOf(direction) + 2) % 4] })
    })
    cues.sort((a, b) => a.at - b.at)
  }
  const cue = [...cues].reverse().find(item => time >= item.at)!
  const next = cues.find(item => item.at > time && item.key === cue.key)
  if (next && next.at - time < .1) return null
  return time - cue.at < .45 ? { key: cue.key, progress: (time - cue.at) / .45 } : null
}

export const demoKeyAt = (time: number) => demoCueAt(time)?.key ?? ''
