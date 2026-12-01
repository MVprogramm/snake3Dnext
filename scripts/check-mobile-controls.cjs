const fs = require('node:fs')
const ts = require('typescript')
const assert = require('node:assert/strict')
function load(path, imports) {
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const exports = {}
  new Function('require', 'exports', code)(name => {
    assert.ok(name in imports, `Unexpected dependency: ${name}`)
    return imports[name]
  }, exports)
  return exports
}
const touch = load('src/engine/events/touchEvent.ts', {})
const swipe = load('src/engine/events/swipeDirectionEvent.ts', { './touchEvent': touch })
for (const [rotated, expected] of [
  [false, ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']],
  [true, ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']],
]) {
  for (const [index, [x, y]] of [[100, 0], [0, 100], [-100, 0], [0, -100]].entries()) {
    touch.setTouch('start', 200, 200)
    touch.setTouch('end', 200 + x, 200 + y)
    assert.equal(swipe.swipeDirectionEvent(rotated), expected[index])
  }
  for (const [x, y] of [[0, 0], [12, 2], [100, 100]]) {
    touch.setTouch('start', 0, 0)
    touch.setTouch('end', x, y)
    assert.equal(swipe.swipeDirectionEvent(rotated), '')
  }
}
const commands = []
let visible = false
const { Wrapper } = load('src/components/Wrapper.tsx', {
  react: { useRef: () => ({ current: null }) },
  'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
  './GameInfo': {},
  '../engine/events/swipeDirectionEvent': swipe,
  '../engine/events/touchEvent': touch,
  '../engine/events/keyboardEvents': { default: event => commands.push(event.code) },
  '../store/menuStore': { useMenuStore: () => ({ isVisible: visible }) },
})
const handlers = Wrapper({ children: null }).props
const finger = (identifier, clientX, clientY) => ({ identifier, clientX, clientY })
const event = (touches, changedTouches, rotated = false) => ({ touches, changedTouches, currentTarget: { dataset: { infoRotated: String(rotated) } } })
const start = finger(1, 0, 0), end = finger(1, 100, 0)
handlers.onTouchStart(event([start], [start], true))
handlers.onTouchEnd(event([], [end], true))
assert.deepEqual(commands, ['ArrowUp'])
commands.length = 0
handlers.onTouchStart(event([start], [start]))
handlers.onTouchCancel()
handlers.onTouchEnd(event([], [end]))
handlers.onTouchStart(event([start], [start]))
handlers.onTouchStart(event([start, finger(2, 0, 0)], [finger(2, 0, 0)]))
handlers.onTouchEnd(event([], [end]))
handlers.onTouchStart(event([start], [start]))
handlers.onTouchEnd(event([], [finger(2, 100, 0)]))
handlers.onTouchStart(event([start], [start]))
handlers.onTouchEnd(event([], [end], true))
assert.deepEqual(commands, [])
visible = true
const menuHandlers = Wrapper({ children: null }).props
menuHandlers.onTouchStart(event([start], [start]))
menuHandlers.onTouchEnd(event([], [end]))
assert.deepEqual(commands, [])
console.log('Mobile controls checks passed: directions, rotation, jitter, cancellation, multi-touch, identity, orientation changes and menu.')
