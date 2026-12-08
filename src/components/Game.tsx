import { useEffect, useRef, useState } from 'react'
import { Scene } from './Scene'
import renderInfo from '../engine/render/renderInfo'
import { useFrame } from '@react-three/fiber'
import setLoop from '../engine/time/setLoop'
import { useMenuStore } from '../store/menuStore'
import keyboardEvents from '../engine/events/keyboardEvents'
import { keyboardPauseEvent } from '../engine/events/pauseEvent'
import { getInterruptGame } from '../engine/events/interruptGameEvent'
import { getCurrentLevel } from '../engine/levels/currentLevel'
import { beginObservationFrame } from '../engine/protocol/observationJournal'
import { observeWorld } from '../engine/protocol/observeWorld'

export const Game = () => {
  const isVisible = useMenuStore((state) => state.isVisible)
  const titleMenu = useMenuStore((state) => state.titleMenu)
  const [showScene, setShowScene] = useState(true)
  const [sceneLevel, setSceneLevel] = useState(getCurrentLevel)
  const sceneLevelRef = useRef(sceneLevel)
  const sceneHiddenRef = useRef(false)

  useEffect(() => {
    document.removeEventListener('keydown', keyboardEvents)
    document.removeEventListener('keydown', keyboardPauseEvent)

    if (isVisible && titleMenu === 'Pause') {
      document.addEventListener('keydown', keyboardPauseEvent)
    } else if (!isVisible) {
      document.addEventListener('keydown', keyboardEvents)
    }

    return () => {
      document.removeEventListener('keydown', keyboardEvents)
      document.removeEventListener('keydown', keyboardPauseEvent)
    }
  }, [isVisible, titleMenu])

  useFrame((_, delta) => beginObservationFrame(delta), -120)
  useFrame(({ gl }, delta) => {
    setLoop(delta)
    observeWorld('loop')
    renderInfo()

    const currentLevel = getCurrentLevel()
    const changedLevel = sceneLevelRef.current !== currentLevel
    if (changedLevel) {
      sceneLevelRef.current = currentLevel
      setSceneLevel(currentLevel)
    }

    // Hide the canvas synchronously, before later animation callbacks can draw
    // reset snake coordinates. React unmounting alone can miss this frame.
    if (changedLevel || getInterruptGame()) {
      sceneHiddenRef.current = true
    } else if (!useMenuStore.getState().isVisible) {
      sceneHiddenRef.current = false
    }
    gl.domElement.style.visibility = sceneHiddenRef.current ? 'hidden' : ''
    const visible = !sceneHiddenRef.current
    if (showScene !== visible) setShowScene(visible)
  }, -100)

  return showScene && <Scene key={sceneLevel} />
}
