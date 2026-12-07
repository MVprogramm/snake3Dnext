import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber'
import { ACESFilmicToneMapping, Group, SRGBColorSpace } from 'three'
import { createTrainingArena } from '../assets/trainingArena/createTrainingArena'
import { Game } from './Game'
import '../styles/trainingArena.css'

function ArenaScene({ mount, handle }: { mount: HTMLDivElement; handle: HTMLButtonElement }) {
  const { gl, camera } = useThree()
  const arena = useRef<ReturnType<typeof createTrainingArena> | null>(null)
  const [gameplay, setGameplay] = useState<Group | null>(null)
  useEffect(() => {
    const instance = createTrainingArena(gl, camera, mount, handle)
    arena.current = instance
    setGameplay(instance.gameplay)
    return () => {
      arena.current = null
      // React owns gameplay resources; dispose only the imported arena.
      instance.gameplay.removeFromParent()
      instance.dispose()
    }
  }, [gl, camera, mount, handle])
  useFrame((_, delta) => arena.current?.render(delta), 1)
  return gameplay && createPortal(<Suspense fallback={null}><Game /></Suspense>, gameplay)
}

export default function ArenaViewport() {
  const [mount, setMount] = useState<HTMLDivElement | null>(null)
  const [handle, setHandle] = useState<HTMLButtonElement | null>(null)
  return <>
    <div ref={setMount} className='training-arena'>
      {mount && handle && <Canvas className='arena-canvas' dpr={[1, 2]} shadows
        gl={{ antialias: true, alpha: true, toneMapping: ACESFilmicToneMapping, outputColorSpace: SRGBColorSpace }}
        camera={{ fov: 38, near: .1, far: 240, zoom: .45 }}>
        <ArenaScene mount={mount} handle={handle} />
      </Canvas>}
    </div>
    <button ref={setHandle} className='arena-pan-handle' type='button'
      aria-label='Крупный план'
      title='Крупный план'
      onTouchStart={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}>
      <svg viewBox='0 0 32 32' fill='none' stroke='currentColor' strokeWidth='2.5' strokeLinecap='round' aria-hidden='true'>
        <circle cx='13' cy='13' r='9' /><path d='m20 20 9 9M9 13h8' />
        <path data-camera-plus d='M13 9v8' />
      </svg>
      <span data-camera-label>Крупный план</span>
    </button>
  </>
}
