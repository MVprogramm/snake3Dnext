const fs = require('node:fs'), ts = require('typescript'), assert = require('node:assert/strict')
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, file)
const { assessSpace } = require('../src/engine/analysis/spaceAssessment.ts')
const config = { arena: { columns: 5, rows: 5, cellSize: 1,
  surface: { width: 7, depth: 7, scaleX: 1, scaleY: 1, cornerCut: 0 } } }
const state = { head: [3, 3, 0, 1], body: [[3, 3], [3, 2], [3, 1]], pending: null,
  obstacles: { fixed: [] }, occupied: { x: [], y: [] }, bonus: { effects: [false, false, false, false] } }
const original = JSON.stringify(state)
const open = assessSpace(config, state)
assert.equal(open.accessibleCells, 23)
assert.equal(open.snakeLength, 2, 'reserve tail is not a visible segment')
assert.equal(open.score, 100)
assert.equal(open.tailReachable, true)
assert.equal(JSON.stringify(state), original)
const prepared = { ...state, pending: [3, 4, 0, 1], body: [[3, 4], [3, 3], [3, 2]] }
assert.deepEqual(assessSpace(config, prepared), open, 'anticipated front must not inflate length or block a cell')
const grown = { ...prepared, body: [...prepared.body, [3, 1]] }
assert.equal(assessSpace(config, grown).snakeLength, 3)
const trapped = { ...state, obstacles: { fixed: [[2, 3], [4, 3], [3, 4], [3, 2]] } }
const trap = assessSpace(config, trapped)
assert.equal(trap.accessibleCells, 0)
assert.equal(trap.score, 0)
assert.equal(trap.tailReachable, false)
// A neighbouring tail can be reached even when all other exits are blocked.
const tailExit = { ...state, obstacles: { fixed: [[2, 3], [4, 3], [3, 4]] } }
assert.equal(assessSpace(config, tailExit).accessibleCells, 0)
assert.equal(assessSpace(config, tailExit).tailReachable, true)
const corridor = { arena: { columns: 3, rows: 1, cellSize: 1,
  surface: { width: 5, depth: 3, scaleX: 1, scaleY: 1, cornerCut: 0 } } }
const narrow = assessSpace(corridor, { ...state, head: [2, 1, 1, 0], body: [[2, 1], [1, 1], [0, 1]] })
assert.equal(narrow.accessibleCells, 1)
assert.equal(narrow.score, 25, 'one free cell for two visible segments gives 25/100')
const dynamic = { ...state, occupied: { x: [[3, 4]], y: [] } }
assert.equal(assessSpace(config, dynamic).accessibleCells, 22, 'actual occupied cells must block flood fill')
assert.equal(assessSpace({}, state).status, 'unavailable')
assert.equal(assessSpace(config, { ...state, bonus: { effects: [false, true, false, false] } }).status, 'unavailable')
assert.equal(assessSpace(config, { ...state, bonus: { effects: [false, false, true, false] } }).status, 'unavailable')
assert.equal(assessSpace(config, { ...state, body: [[1, 1], [1, 2]] }).status, 'unavailable')
const cut = { arena: { ...config.arena, surface: { width: 5, depth: 5, scaleX: 1, scaleY: 1, cornerCut: 1 } } }
assert(assessSpace(cut, state).accessibleCells < open.accessibleCells, 'saved cut-corner geometry must restrict the reachable area')
console.log('PASS: snapshot flood fill, enclosure, actual occupied cells, reserved/pending body normalization, tail access, growth, bonuses and missing metadata; input is unchanged.')
