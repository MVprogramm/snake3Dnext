const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict')
const source = fs.readFileSync('src/components/ControlsDemo.tsx', 'utf8')
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, file)
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText
let time = 0, stateIndex = 0, started = 0, closed = 0, touchMode = false
const result = { exports: {} }
function dependency(name) {
  if (name === 'react') return {
    useEffect() {}, useCallback: callback => callback, useRef: () => ({ current: null }), useId: () => 'test',
    useState: () => [stateIndex++ === 0 ? time : stateIndex === 3, () => {}],
  }
  if (name.includes('useTouchControls')) return { useTouchControls: () => touchMode }
  if (name.includes('controlsDemo/timeline')) return require('../src/assets/controlsDemo/timeline.ts')
  if (name === 'next/dynamic') return { default: () => function DemoScene() {} }
  if (name.endsWith('.css')) return {}
  if (name === 'react/jsx-runtime') return require(name)
  throw new Error(`Demo must not load the gameplay engine: ${name}`)
}
new Function('require', 'exports', code)(dependency, result.exports)
function render(at) {
  time = at; stateIndex = 0
  const tree = result.exports.default({ onStart: () => started++, onClose: () => closed++ })
  const nodes = []
  function visit(node) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(visit); return }
    nodes.push(node); visit(node.props?.children)
  }
  visit(tree)
  return nodes
}
for (const [at, key] of [[0,'\u2192'],[3,'\u2192'],[6,'\u2192'],[6.5,'\u2191'],[8.5,'\u2192'],[9,'\u2192'],[12,'\u2190'],[15,'Space'],[15.5,''],[16,''],[17.5,''],[18,'Space'],[22,'\u2190'],[25,'']]) {
  const nodes = render(at)
  const scene = nodes.find(node => typeof node.type === 'function')
  assert.equal(scene.props.time, at)
  const pressed = nodes.find(node => node.type === 'kbd' && node.props.className === 'is-pressed')
  assert.equal(pressed?.props['data-key'] ?? '', key, `key cue at ${at}s`)
  assert.equal(nodes.some(node => node.props.className === 'controls-demo-pause'), at >= 15 && at < 18)
  assert.equal(nodes.find(node => node.props.className === 'controls-demo-field').props['data-paused'], at >= 15 && at < 18)
  assert.equal(nodes.some(node => node.props.className === 'controls-demo-stop'), at >= 22)
  assert(!nodes.some(node => ['controls-demo-lesson','controls-demo-tip'].includes(node.props.className)))
  const progress = nodes.find(node => node.type === 'progress')
  assert.equal(progress.props.value, at); assert.equal(progress.props.max,25)
}
const nodes = render(25)
nodes.find(node => node.type === 'button' && node.props.className === 'controls-demo-start').props.onClick()
nodes.find(node => node.type === 'button' && node.props.className === 'controls-demo-close').props.onClick()
assert.equal(started, 1); assert.equal(closed, 1)
console.log('PASS: extended timeline/UI/key synchronization, pause, stop, completion and start/close actions.')

const {createDemoFrames,pointAt,routeDistance}=require('../src/assets/controlsDemo/replay.ts')
const {DEMO_DURATION, SPEED_STAGES, DEMO_APPLE_AT, demoMotionTime, demoSpeedAt, demoKeyAt}=require('../src/assets/controlsDemo/timeline.ts')
const frames=createDemoFrames()
assert.equal(DEMO_DURATION,25)
assert.equal(frames.length,1501)
for(const [time,x,y] of [[0,150,210],[3,210,210],[6,330,210],[6.5,360,210],[8.5,360,90],[DEMO_APPLE_AT,500,90],[12,490,210],[15,190,210],[18,190,210],[22,200,90],[25,200,90]]){
  const point=pointAt(routeDistance(time)+80)
  assert(Math.abs(point.x-x)<1e-8 && Math.abs(point.y-y)<1e-8,`route at ${time}s`)
}
assert(frames[Math.floor(DEMO_APPLE_AT*60)].appleVisible)
assert(!frames[Math.ceil(DEMO_APPLE_AT*60)].appleVisible)
assert(frames[10.2*60].mouth>.95)
assert(frames[10.2*60].poses[0].z>.5)
assert.equal(frames[10*60].poses.length,5)
assert.equal(frames[11*60].poses.length,6)
for(let f=15*60;f<18*60;f++)assert.deepEqual(frames[f],frames[15*60],'three-second Space pause freezes all animations')
assert(frames.every(frame=>frame.poses.at(-1).z===0))
for(let index=0;index<SPEED_STAGES.length-1;index++){
  const stage=SPEED_STAGES[index],end=SPEED_STAGES[index+1].at
  if(index<5)assert(demoMotionTime(end)-demoMotionTime(stage.at)>=3,'each of the five speeds gets at least three moving seconds')
  const mid=stage.at+.5
  assert.equal(demoSpeedAt(mid),stage.speed)
  const indicator=render(mid).find(node=>node.props.className==='controls-demo-speed')
  assert(indicator.props['aria-label'].includes(String(stage.speed)))
  let measured=false
  for(let f=Math.round(stage.at*60)+2;f<Math.round(end*60)-14;f++){
    const a=frames[f].poses[0],b=frames[f+12].poses[0]
    if(Math.abs(a.yaw-b.yaw)<1e-8 && a.z<.01 && b.z<.01 && Math.abs(Math.hypot(b.x-a.x,b.y-a.y)/.2-stage.speed)<.02){measured=true;break}
  }
  assert(measured,`rendered head must sustain speed ${stage.speed}`)
}
assert.deepEqual([...new Set(SPEED_STAGES.map(stage=>stage.speed))].sort(),[0,1,2,3,4,5])
for(let f=22*60;f<frames.length;f++)assert.deepEqual(frames[f],frames[22*60],'three-second zero-speed stop must be completely still')
assert(demoKeyAt(22) && demoKeyAt(22)!=='Space')
for(let f=0;f<frames.length;f++){
  const p=pointAt(routeDistance(f/60)+80)
  assert(p.x>=150 && p.x<=500 && p.y>=90 && p.y<=210)
}
assert.deepEqual(createDemoFrames(),frames)
console.log('PASS: 25s total, all five real speeds held for at least 3s, braking, 3s pause, 3s stop, cue synchronization, contained route, eating and deterministic replay.')

for(const mode of [false,true,null]){
  touchMode=mode
  for(const at of [0,6.5,9,15,18,22]){
    const nodes=render(at)
    assert.equal(nodes.some(node=>node.props.className==='controls-demo-keys'),mode===false)
    const gesture=nodes.find(node=>node.props.className==='controls-demo-gesture')
    assert.equal(!!gesture,mode===true)
    if(mode===true){
      assert(!nodes.some(node=>node.type==='kbd'),'touch mode must not show keyboard hints')
      const cue=demoKeyAt(at)
      assert.equal(gesture.props['data-direction'],cue==='Space'?'':cue,'swipe follows the same turn/speed cue, without inventing a tap-to-pause gesture')
    }
  }
}
console.log('PASS: gesture/keyboard variants and unresolved-device state, synchronized swipes and no keyboard hints on touch screens.')
