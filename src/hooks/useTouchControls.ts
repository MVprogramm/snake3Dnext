import { useEffect, useRef, useState } from 'react'

// Capability wins over keyboard/mouse availability, including hybrid laptops.
export const prefersTouchControls = (touchPoints: number, coarsePointer: boolean) => touchPoints > 0 || coarsePointer

export function useTouchControls() {
  const [touch, setTouch] = useState<boolean | null>(null)
  const observedTouch = useRef(false)
  useEffect(() => {
    const coarse = window.matchMedia('(any-pointer: coarse)')
    const refresh = () => setTouch(observedTouch.current || prefersTouchControls(navigator.maxTouchPoints, coarse.matches))
    const observe = (event: PointerEvent) => {
      if (event.pointerType === 'touch') observedTouch.current = true
      refresh()
    }
    refresh()
    coarse.addEventListener('change', refresh)
    window.addEventListener('pointerdown', observe, { passive: true })
    return () => {
      coarse.removeEventListener('change', refresh)
      window.removeEventListener('pointerdown', observe)
    }
  }, [])
  return touch
}
