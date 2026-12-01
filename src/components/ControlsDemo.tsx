import { useCallback, useEffect, useId, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { DEMO_DURATION as DURATION, DEMO_STOP_AT, demoCueAt, demoPaused, demoSpeedAt } from '../assets/controlsDemo/timeline'
import { useTouchControls } from '../hooks/useTouchControls'
import '../styles/controlsDemo.css'

const ControlsDemoScene = dynamic(() => import('./ControlsDemoScene'), { ssr: false })

function GestureCue({ cue }: { cue: ReturnType<typeof demoCueAt> }) {
  // Only show gestures actually implemented by swipeDirectionEvent.
  const swipe = cue && cue.key !== 'Space' ? cue : null
  const vectors: Record<string, [number, number]> = { '→': [1, 0], '←': [-1, 0], '↑': [0, -1], '↓': [0, 1] }
  const [dx, dy] = swipe ? vectors[swipe.key] ?? [0, 0] : [0, 0]
  const progress = swipe?.progress ?? .5
  return <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
    {swipe && <g stroke='#7defff' strokeWidth='2.5' fill='none' strokeLinecap='round'>
      <path d={`M${50 - dx * 18} ${35 - dy * 18} L${50 + dx * 18} ${35 + dy * 18}`} strokeDasharray='3 5' />
      <path d={`M${50 + dx * 13 - dy * 5} ${35 + dy * 13 + dx * 5} L${50 + dx * 20} ${35 + dy * 20} L${50 + dx * 13 + dy * 5} ${35 + dy * 13 - dx * 5}`} />
    </g>}
    <g transform={`translate(${50 + dx * (progress - .5) * 36} ${35 + dy * (progress - .5) * 36})`} opacity={swipe ? 1 : .45}>
      <circle r='10' fill='#7defff' fillOpacity='.2' />
      <path d='M-5 17V0a5 5 0 0 1 10 0v12c4-3 8-1 9 3 4-2 8 0 8 4 6 0 8 4 7 10l-2 15H3L-9 29c-5-7 0-13 4-7'
        fill='#0c2335' stroke='#d9faff' strokeWidth='2' strokeLinejoin='round' />
    </g>
  </svg>
}

function StatusIcon({ paused }: { paused: boolean }) {
  return <svg className='controls-demo-status-icon' viewBox='0 0 40 40' fill='none' aria-hidden='true' focusable='false'>
    <circle cx='20' cy='20' r='18' stroke='currentColor' strokeWidth='2' />
    {paused ? <g fill='currentColor'><rect x='12' y='12' width='5' height='16' rx='1' /><rect x='23' y='12' width='5' height='16' rx='1' /></g>
      : <rect x='13' y='13' width='14' height='14' rx='1' fill='currentColor' />}
  </svg>
}

export default function ControlsDemo({ onClose, onStart }: { onClose: () => void; onStart: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [ready, setReady] = useState(false)
  const elapsed = useRef(0)
  const id = useId().replace(/:/g, '')
  const touchControls = useTouchControls()

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const element = dialog.current
    element?.showModal()
    return () => {
      element?.close()
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [])

  const onReady = useCallback(() => {
    setReady(true)
    setPlaying(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [])

  useEffect(() => {
    if (!playing) return
    let frame = 0, previous = 0
    const update = (now: number) => {
      if (previous && !document.hidden) elapsed.current = Math.min(DURATION, elapsed.current + Math.min((now - previous) / 1000, .1))
      previous = now
      setTime(elapsed.current)
      if (elapsed.current < DURATION) frame = requestAnimationFrame(update)
      else setPlaying(false)
    }
    frame = requestAnimationFrame(update)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const keys = ['↑', '←', '↓', '→', 'Space']
  const cue = demoCueAt(time)
  const pressedKey = cue?.key ?? ''
  const speed = demoSpeedAt(time)

  function replay() {
    elapsed.current = 0
    setTime(0)
    setPlaying(true)
  }

  return (
    <dialog ref={dialog} className='controls-demo' aria-labelledby={`${id}-title`}
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className='controls-demo-content'>
        <header className='controls-demo-header'>
          <div><span className='controls-demo-eyebrow'>SNAKE 3D · ДЕМО / {DURATION} СЕК</span><h2 id={`${id}-title`}>Как управлять змейкой</h2></div>
          <button type='button' className='controls-demo-close' onClick={onClose} aria-label='Закрыть демонстрацию' autoFocus>×</button>
        </header>
        <div className='controls-demo-field' data-paused={ready && demoPaused(time)} role='img' aria-label='Игровые модели змейки и яблока: повороты, поедание и пауза'>
          <ControlsDemoScene time={time} onReady={onReady} />
          {ready && <div className='controls-demo-speed' aria-label={`Скорость ${speed} из 5`}>
            <span>{speed} / 5</span>
            <span className='controls-demo-speed-bars' aria-hidden='true'>{[1, 2, 3, 4, 5].map(level => <i key={level} data-active={level <= speed} />)}</span>
          </div>}
          {touchControls === true && <div className='controls-demo-gesture' role='img' aria-label={cue && cue.key !== 'Space' ? `Свайп ${cue.key}` : 'Управление свайпами'} data-direction={cue?.key === 'Space' ? '' : pressedKey}>
            <GestureCue cue={cue} />
          </div>}
          {touchControls === false && <div className='controls-demo-keys' aria-label='Нажатия клавиш в демонстрации'>
            {keys.map(key => <kbd key={key} data-key={key} className={pressedKey === key ? 'is-pressed' : ''}>{key === 'Space' ? 'Пробел' : key}</kbd>)}
          </div>}
          {!ready && <div className='controls-demo-scene-status' role='status'>Загружаем модели из игры…</div>}
          {ready && demoPaused(time) && <div className='controls-demo-pause' role='status'><StatusIcon paused /><strong>ПАУЗА</strong></div>}
          {ready && time >= DEMO_STOP_AT && <div className='controls-demo-stop' role='status'><StatusIcon paused={false} /><strong>СТОП</strong></div>}
        </div>
        <progress className='controls-demo-progress' max={DURATION} value={time} aria-label='Ход демонстрации' />
        <footer className='controls-demo-actions'>
          <button type='button' disabled={!ready} onClick={() => time >= DURATION ? replay() : setPlaying(value => !value)}>{time >= DURATION ? '↺ Повторить' : playing ? 'Ⅱ Остановить демо' : '▶ Смотреть демо'}</button>
          <button type='button' className='controls-demo-start' onClick={onStart}>{time >= DURATION ? 'Попробовать в игре →' : 'Пропустить и играть →'}</button>
        </footer>
      </div>
    </dialog>
  )
}
