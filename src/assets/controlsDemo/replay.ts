import { SmoothSnakeTrail } from '../../animations/snakeAnimation/smoothSnakeTrail'
import { getEatingLiftHeights } from '../../animations/snakeAnimation/bodyAnimations/snakeEatingLift'

import { DEMO_DURATION, DEMO_APPLE_AT, demoMotionTime, pointAt, routeDistance } from './timeline'
export { pointAt, routeDistance } from './timeline'

// Sample the game's pure animation helpers on a private timeline. Replay and
// seeking select the same poses without mutating any live gameplay state.
export function createDemoFrames() {
  const trail = new SmoothSnakeTrail()
  let heights = Array(8).fill(0) as number[], mouth = 0, previousMotion = 0
  return Array.from({ length: DEMO_DURATION * 60 + 1 }, (_, frame) => {
    const time = frame / 60
    const motionTime = demoMotionTime(time)
    const delta = motionTime - previousMotion
    previousMotion = motionTime
    const raising = routeDistance(time) >= 435 && time < DEMO_APPLE_AT
    heights = getEatingLiftHeights(heights, raising, 1, delta)
    mouth += ((raising ? 1 : 0) - mouth) * (1 - Math.exp(-50 * delta))
    const count = time < DEMO_APPLE_AT ? 5 : 6
    const source = Array.from({ length: 8 }, (_, index) => {
      const point = pointAt(routeDistance(time) + 80 - index * 20)
      return [(point.x - 320) / 20, (150 - point.y) / 20, heights[index]]
    })
    return { poses: trail.update(source, count), mouth, motionTime, appleVisible: time < DEMO_APPLE_AT }
  })
}
