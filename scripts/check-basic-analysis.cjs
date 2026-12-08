const fs = require('node:fs'), ts = require('typescript'), assert = require('node:assert/strict')
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, file)
const { analyzeObservation } = require('../src/engine/analysis/analyzeObservation.ts')
const copy = value => JSON.parse(JSON.stringify(value))
const initial = { head: [1, 1, 0, 1], body: [[1, 1], [1, 0], [1, -1]], pending: null,
  queue: [], speed: 1, running: false, paused: false, food: [1, 2], foodNumber: 0,
  lives: 3, score: 0, obstacles: { x: [], y: [], fixed: [], dx: [], dy: [] },
  occupied: { x: [], y: [] }, bonus: { type: null, value: null, cell: null, available: false, effects: [false, false, false, false] } }
function sample() {
  const records = [
    { phase: 'initial', changes: copy(initial) },
    { phase: 'snake-step', changes: { pending: [1, 2, 0, 1], running: true }, bodyShift: [1, 2] },
    { phase: 'snake-step', changes: { head: [1, 2, 0, 1], pending: [1, 3, 0, 1] }, bodyShift: [1, 3] },
    { phase: 'event:food eaten', changes: { score: 1, foodNumber: 1, body: [[1, 3], [1, 2], [1, 1], [1, 0]] } },
    { phase: 'level-complete', changes: { running: false } },
  ].map((record, seq) => ({ ...record, seq, frame: seq, elapsedMs: seq * 100, activeMs: seq * 50, legacyIndex: seq }))
  return { version: 1, id: 'analysis-test', level: 1, status: 'completed', legacyStartIndex: 0,
    configuration: { level: { food: '1' } }, records }
}
const journal = sample(), original = JSON.stringify(journal)
const result = analyzeObservation(journal)
assert.equal(result.status, 'completed')
assert.equal(result.confirmedCells, 1, 'two prepared shifts include only one confirmed head move')
assert.equal(result.pendingStep, true)
assert.equal(result.foodEaten, 1)
assert.equal(result.activeMs, 200)
assert.equal(result.segments[0].confirmedCells, 1)
assert.equal(result.segments[0].activeMs, 150)
assert.equal(result.foodTargetMatches, true)
assert.equal(result.spaceScore, null, 'missing geometry must not become a zero or perfect score')
assert.equal(result.spaceMeasurements, 0)
assert.equal(JSON.stringify(journal), original)
const collision = sample()
collision.status = 'game_over'
collision.records[4] = { ...collision.records[4], phase: 'event:life lost', changes: {
  head: [1, 2, 0, 0], pending: null, lives: 2, running: false, body: initial.body,
} }
const lost = analyzeObservation(collision)
assert.equal(lost.confirmedCells, 1)
assert.equal(lost.livesLost, 1)
assert.equal(lost.lifeLossEvents, 1)
assert.equal(lost.pendingStep, false)
const jump = sample(); jump.records[2].changes.head = [9, 9, 0, 1]
assert.equal(analyzeObservation(jump).confirmedCells, null)
const malformed = sample(); malformed.records[3].activeMs = -1
assert.equal(analyzeObservation(malformed).status, 'unavailable')
const missing = sample(); delete missing.records[0].changes.body
assert.equal(analyzeObservation(missing).status, 'unavailable')
const badShift = sample(); badShift.records[1].bodyShift = 0
assert.equal(analyzeObservation(badShift).status, 'unavailable')
const mismatch = sample(); mismatch.configuration.level.food = '5'
assert.equal(analyzeObservation(mismatch).foodTargetMatches, false)
const active = sample(); active.status = 'recording'
assert.equal(analyzeObservation(active).status, 'unavailable')
console.log('PASS: confirmed versus pending steps, food segments, growth/rollback, losses, malformed journals, incomplete sessions and target mismatch; source is unchanged.')
for (const filename of process.argv.slice(2)) {
  const raw = fs.readFileSync(filename, 'utf8').trim()
  const input = JSON.parse(raw.startsWith('{') ? raw : '{' + raw)
  const analysis = analyzeObservation(input)
  assert.equal(analysis.status, 'completed', analysis.reason)
  console.log(JSON.stringify({ id: input.id, ...analysis }))
}
