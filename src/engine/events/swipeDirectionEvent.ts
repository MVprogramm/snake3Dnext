import { getTouch } from './touchEvent'

const MIN_SWIPE_DISTANCE = 20

// Undo the portrait arena's clockwise CSS rotation before decoding the gesture.
export const swipeDirectionEvent = (rotated = false): string => {
  const [start, end] = getTouch()
  const screenX = end.x - start.x
  const screenY = end.y - start.y
  const x = rotated ? screenY : screenX
  const y = rotated ? -screenX : screenY
  const horizontal = Math.abs(x)
  const vertical = Math.abs(y)

  if (Math.max(horizontal, vertical) < MIN_SWIPE_DISTANCE) return ''
  if (Math.abs(horizontal - vertical) <= 1) return ''
  if (horizontal > vertical) return x > 0 ? 'ArrowRight' : 'ArrowLeft'
  return y > 0 ? 'ArrowDown' : 'ArrowUp'
}
