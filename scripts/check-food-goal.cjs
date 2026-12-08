const fs = require('node:fs'), path = require('node:path'), ts = require('typescript')
const assert = require('node:assert/strict')
for (const ext of ['.ts', '.tsx']) require.extensions[ext] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020 },
}).outputText, file)
const stored = new Map()
global.localStorage = { setItem: (key, value) => stored.set(key, value) }
global.location = { reload() {} }
global.document = { querySelector: () => null, querySelectorAll: () => [] }
const repo = path.resolve('src/services/gameSessionRepository.ts')
require.cache[repo] = { id: repo, filename: repo, loaded: true, exports: { saveGameSession: async () => {} } }
const init = require('../src/engine/events/setInitialLevelOfGame.ts').default
const protocol = require('../src/engine/protocol/protocol.ts')
const food = require('../src/engine/food/food.ts')
const count = require('../src/engine/food/currentFoodNumber.ts')
const snake = require('../src/engine/snake/snake.ts')
const level = require('../src/engine/levels/currentLevel.ts')
const catchFood = require('../src/engine/events/snakeCatchesFoodEvent.ts').snakeCatchesFoodEvent
function eat() {
  const [x, y] = food.getFoodCoord()
  snake.setSnakeHeadParams({ snakeHeadCoordX: x, snakeHeadCoordY: y, snakeHeadStepX: 0, snakeHeadStepY: 1 })
  catchFood()
}
init(1); eat(); eat()
assert.equal(count.getCurrentFoodNumber(), 2)
const firstAttempt = JSON.stringify(protocol.getProtocol())
const prefixLength = protocol.getProtocol().length
init(1)
assert.equal(count.getCurrentFoodNumber(), 0)
assert.equal(count.howMuchIsLeftToEat(), 5)
assert.equal(JSON.stringify(protocol.getProtocol().slice(0, prefixLength)), firstAttempt)
assert.equal(require('../src/engine/protocol/findLastMoveDirection.ts').default().name, '')
// Extra placements must not count as consumed food.
require('../src/engine/events/setFoodEvent.ts').default()
count.setCurrentFoodNumber(1)
assert.equal(count.getCurrentFoodNumber(), 0)
for (let eaten = 1; eaten <= 4; eaten++) {
  eat()
  assert.equal(level.getCurrentLevel(), 1, 'four apples must not complete a five-apple goal')
  assert.equal(count.getCurrentFoodNumber(), eaten)
  assert.equal(count.howMuchIsLeftToEat(), 5 - eaten)
}
eat()
assert.equal(level.getCurrentLevel(), 2)
assert.equal(count.getCurrentFoodNumber(), 0)
const journal = JSON.parse(stored.get('snake3d.observation.v1'))
assert.equal(journal.status, 'completed')
assert.equal(journal.analysis.foodEaten, 5)
assert.equal(journal.analysis.foodTargetMatches, true)
assert.equal(journal.analysis.confirmedCells, null, 'direct test teleports must not be reported as a measured path')
console.log('PASS: repeated level starts and extra placements do not count as eaten food; level 1 completes after exactly five apples and stores five in analysis.')
