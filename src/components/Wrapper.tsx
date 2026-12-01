import { ReactNode, useRef } from 'react'
import GameInfo from './GameInfo'
import { swipeDirectionEvent } from '../engine/events/swipeDirectionEvent'
import { setTouch } from '../engine/events/touchEvent'
import keyboardEvents from '../engine/events/keyboardEvents'
// import GameButtons from "../GameButtons/GameButtons";
import { useMenuStore } from '../store/menuStore'

export function Wrapper({ children }: { children: ReactNode }) {
  const { isVisible } = useMenuStore()
  const gesture = useRef<{ id: number; rotated: boolean } | null>(null)
  const cancelTouch = () => { gesture.current = null }
  const startTouch = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isVisible || e.touches.length !== 1) {
      cancelTouch()
      return
    }
    const touch = e.touches[0]
    gesture.current = {
      id: touch.identifier,
      rotated: e.currentTarget.dataset.infoRotated === 'true',
    }
    setTouch('start', touch.clientX, touch.clientY)
  }
  const endTouch = (e: React.TouchEvent<HTMLDivElement>) => {
    const active = gesture.current
    cancelTouch()
    if (!active || e.touches.length !== 0) return
    const touch = Array.from(e.changedTouches).find(t => t.identifier === active.id)
    const rotated = e.currentTarget.dataset.infoRotated === 'true'
    if (touch && !isVisible && rotated === active.rotated) {
      setTouch('end', touch.clientX, touch.clientY)
      const swipeCode = swipeDirectionEvent(rotated)
      if (swipeCode) keyboardEvents({ code: swipeCode } as KeyboardEvent)
    }
  }
  return (
    <div className='wrapper' onTouchStart={startTouch} onTouchEnd={endTouch} onTouchCancel={cancelTouch}>
      <GameInfo />
      {children}
      {/* <GameButtons /> */}
    </div>
  )
}
