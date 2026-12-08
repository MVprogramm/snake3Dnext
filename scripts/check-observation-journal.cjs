// Real engine comparison in isolated processes, with identical random input.
const assert = require('node:assert/strict')
if (!process.argv.includes('--scenario')) {
  const { execFileSync } = require('node:child_process')
  const run = mode => JSON.parse(execFileSync(process.execPath, [__filename, '--scenario', mode], { encoding: 'utf8' }))
  const baseline = run('off'), observed = run('on')
  assert.deepEqual(observed.game, baseline.game, 'passive recording must preserve engine state, legacy protocol and RNG calls')
  assert(observed.records > 0)
  assert(observed.shifts > 0, 'ordinary movement should use compact body shifts')
  console.log(`PASS: identical gameplay and legacy protocol on/off; ${observed.records} records, ${observed.shifts} compact shifts, ${observed.bytes} bytes in the scripted scenario.`)
  process.exit(0)
}

const fs = require('node:fs'), path = require('node:path'), ts = require('typescript')
for (const ext of ['.ts', '.tsx']) require.extensions[ext] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020 },
}).outputText, file)
console.log = () => {}
let randomState = 12345, randomCalls = 0
Math.random = () => { randomCalls++; randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0; return randomState / 4294967296 }
const stored = new Map()
global.localStorage = { setItem: (key, value) => stored.set(key, value) }
global.location = { reload() {} }
global.document = { querySelector: () => null, querySelectorAll: () => [] }
global.setInterval = () => 0
global.setTimeout = () => 0
const repo = path.resolve('src/services/gameSessionRepository.ts')
require.cache[repo] = { id: repo, filename: repo, loaded: true, exports: { saveGameSession: async () => {} } }
const journal = require('../src/engine/protocol/observationJournal.ts')
const enabled = process.argv.at(-1) === 'on'
journal.setObservationEnabled(enabled)
const protocol = require('../src/engine/protocol/protocol.ts')
const init = require('../src/engine/events/setInitialLevelOfGame.ts').default
const keyboard = require('../src/engine/events/keyboardEvents.ts').default
const { advanceSnake } = require('../src/engine/snake/advanceSnake.ts')
const snake = require('../src/engine/snake/snake.ts')
const { observeWorld } = require('../src/engine/protocol/observeWorld.ts')
const timer = require('../src/engine/time/timer.ts')
const timerState = require('../src/engine/time/isTimer.ts')
const menu = require('../src/store/menuStore.ts').useMenuStore
const food = require('../src/engine/food/food.ts')
init(1)
if (menu.getState().isVisible) menu.getState().toggleModal()
// Force a real food/growth transition using a valid free cell next to the start.
const initial = snake.getSnakeHeadParams()
food.setFoodCoord([initial.snakeHeadCoordX + 1, initial.snakeHeadCoordY])
observeWorld('test-food-placement')
keyboard({ code: 'ArrowRight' })
const catchesFood = require('../src/engine/events/snakeCatchesFoodEvent.ts').snakeCatchesFoodEvent
const moveObstacles = require('../src/engine/obstacles/moveObstacles.ts').default
const obstaclesState = require('../src/engine/obstacles/getAllObstacles.ts')
const highlighted = require('../src/engine/obstacles/highlightedObstacleCells.ts')
const mistake = require('../src/engine/lives/isMistake.ts')
for (let frame = 0; frame < 18; frame++) {
  journal.beginObservationFrame(frame % 2 ? 1 / 30 : 1 / 60)
  if (frame === 3) { keyboard({ code: 'ArrowUp' }); keyboard({ code: 'ArrowLeft' }); keyboard({ code: 'ArrowDown' }) }
  if (frame === 6) keyboard({ code: 'ArrowLeft' })
  if (frame === 8 || frame === 10) keyboard({ code: 'Space' })
  if (frame === 11) keyboard({ code: 'ArrowDown' })
  if (frame % 3 === 0) {
    const forced = !timerState.checkTimerWorking() && mistake.checkMistake()
    moveObstacles('x', forced); moveObstacles('y', forced)
    const obstacles = obstaclesState.getAllObstacles()
    highlighted.setMovingObstacleVisualPositions('x', obstacles.xCoord)
    highlighted.setMovingObstacleVisualPositions('y', obstacles.yCoord)
    observeWorld('test-obstacles')
  }
  if (timerState.checkTimerWorking()) { advanceSnake(); catchesFood(); timer.setTimer(20) }
  observeWorld('test-loop')
}
// Unchanged idle observations must not grow the journal.
const count = journal.getObservationSnapshot()?.records.length ?? 0
for (let i = 0; i < 100; i++) observeWorld('idle')
assert.equal(journal.getObservationSnapshot()?.records.length ?? 0, count)
const snapshot = journal.getObservationSnapshot()
let records = 0, shifts = 0, bytes = 0
if (enabled) {
  assert(snapshot)
  let state = null
  for (const record of snapshot.records) state = journal.applyObservation(state, record)
  assert.deepEqual(state.body, snake.getSnakeBodyCoord())
  assert(protocol.getProtocol().some(event => event.name === 'food eaten'), 'scenario must exercise food and growth')
  const head = snake.getSnakeHeadParams()
  assert.deepEqual(state.head, [head.snakeHeadCoordX, head.snakeHeadCoordY, head.snakeHeadStepX, head.snakeHeadStepY])
  assert(snapshot.records.some(record => record.changes.queue?.length), 'accepted queued turns must be recorded')
  assert(snapshot.records.some(record => record.changes.paused === true), 'pause must be recorded')
  snapshot.records[0].changes.body[0][0] = -999
  assert.notEqual(journal.getObservationSnapshot().records[0].changes.body[0][0], -999)
  // Restore after deliberately mutating only the exported copy.
  journal.finishObservation('completed')
  const saved = JSON.parse(stored.get(journal.OBSERVATION_STORAGE_KEY))
  assert.equal(saved.status, 'completed')
  const savedText = stored.get(journal.OBSERVATION_STORAGE_KEY)
  records = saved.records.length
  shifts = saved.records.filter(record => record.bodyShift).length
  bytes = Buffer.byteLength(savedText)
  const legacy = JSON.stringify(protocol.getProtocol())
  // Storage errors cannot propagate into gameplay.
  global.localStorage.setItem = () => { throw new Error('quota') }
  const warn = console.warn; console.warn = () => {}
  journal.startObservation(2, protocol.getProtocol().length, {})
  assert.doesNotThrow(() => journal.finishObservation('completed'))
  console.warn = warn
  assert.equal(JSON.stringify(protocol.getProtocol()), legacy)
  assert.equal(savedText, stored.get(journal.OBSERVATION_STORAGE_KEY))
}
process.stdout.write(JSON.stringify({ game: {
  protocol: protocol.getProtocol(), head: snake.getSnakeHeadParams(), body: snake.getSnakeBodyCoord(),
  food: food.getFoodCoord(), timer: timer.getTimer(), running: timerState.checkTimerWorking(),
  step: require('../src/engine/time/timerStepPerLevel.ts').getStep(),
  lives: require('../src/engine/lives/lives.ts').getLives(), score: require('../src/engine/scores/scores.ts').getScores(),
  obstacles: require('../src/engine/obstacles/getAllObstacles.ts').getAllObstacles(), randomCalls,
}, records, shifts, bytes }))
