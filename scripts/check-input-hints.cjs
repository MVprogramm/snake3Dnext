const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict')
const code = ts.transpileModule(fs.readFileSync('src/hooks/useTouchControls.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText

function mount(points, coarsePointer) {
  let state = null, cleanup
  const observed = { current: false }, listeners = new Map(), changes = new Set()
  const query = { matches: coarsePointer, addEventListener: (_, callback) => changes.add(callback), removeEventListener: (_, callback) => changes.delete(callback) }
  const window = { matchMedia: () => query, addEventListener: (name, callback) => listeners.set(name, callback), removeEventListener: name => listeners.delete(name) }
  const navigator = { maxTouchPoints: points }
  const module = { exports: {} }
  const react = { useState: () => [state, value => { state = value }], useRef: () => observed, useEffect: effect => { cleanup = effect() } }
  new Function('require', 'exports', 'window', 'navigator', code)(() => react, module.exports, window, navigator)
  module.exports.useTouchControls()
  return {
    get value() { return state },
    pointer: type => listeners.get('pointerdown')({ pointerType: type }),
    coarse(value) { query.matches = value; changes.forEach(callback => callback()) },
    dispose() { cleanup(); assert.equal(listeners.size, 0); assert.equal(changes.size, 0) },
  }
}

for (const [points, coarse, expected] of [[0,false,false],[0,true,true],[1,false,true],[10,false,true],[10,true,true]]) {
  const session = mount(points,coarse)
  assert.equal(session.value,expected)
  session.pointer('mouse')
  assert.equal(session.value,expected,'mouse/keyboard availability must not override touch capability')
  session.dispose()
}
const session = mount(0,false)
session.coarse(true); assert.equal(session.value,true)
session.coarse(false); assert.equal(session.value,false)
session.pointer('touch'); assert.equal(session.value,true)
session.pointer('mouse'); session.coarse(false)
assert.equal(session.value,true,'observed touch takes priority even when capability reporting is incomplete')
session.dispose()
console.log('PASS: keyboard-only, touch, hybrid/fine-pointer touch, coarse fallback, capability changes, observed-touch priority and listener cleanup.')
