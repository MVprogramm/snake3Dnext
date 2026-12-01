import { MathUtils } from 'three'
import { getSnakeJawProps } from '../../animations/snakeAnimation/headAnimations/foodEatenAnimation'
import SportSnakeModel from './SportSnakeModel'

const getMouth = () => MathUtils.clamp((Number(getSnakeJawProps()['rotation-x']) + .05) / -1.25, 0, 1)

export default function SportSnakePart({ part }: { part: 'head' | 'body' | 'tail' }) {
  return <SportSnakeModel part={part} getMouth={getMouth} />
}
