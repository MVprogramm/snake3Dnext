import { Component, type ReactNode } from 'react'

// Canvas initializes its renderer in a layout effect, outside startup try/catch.
export default class WebGLBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return <div role='alert' style={{ position: 'relative', zIndex: 4, padding: 24, textAlign: 'center', color: '#fff', background: '#062b35' }}>
        <h3>Не удалось запустить 3D</h3>
        <p>Проверьте, включено ли аппаратное ускорение в браузере. Закройте другие вкладки с 3D и перезапустите браузер.</p>
        <button type='button' onClick={() => this.setState({ failed: false })}>Повторить</button>
      </div>
    }
    return this.props.children
  }
}
