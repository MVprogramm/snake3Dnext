// Protocol audit diagnostics and regression checks. No browser or server writes.
const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const ts = require('typescript')

function load(file, dependencies, globals = {}) {
  const source = fs.readFileSync(file, 'utf8')
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  const exports = {}
  const requireStub = name => {
    assert(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`)
    return dependencies[name]
  }
  vm.runInNewContext(code, { exports, require: requireStub, console, ...globals }, { filename: file })
  return exports
}

async function main() {
  let time = 0
  const protocol = load('src/engine/protocol/protocol.ts', {
    '../time/timer': { getTimer: () => time },
  })
  protocol.addEvent({ name: 'start level', value: 1 })
  time = 100
  protocol.addEvent({ name: 'food eaten', value: 1 })
  time = 120
  protocol.addEvent({ name: 'level is complete', value: 1 })
  assert.equal(protocol.getProtocol().at(-1).time, 100)
  time = 0
  protocol.addEvent({ name: 'start level', value: 2 })
  assert.equal(protocol.getProtocol().at(-1).time, 0)
  console.log('CONFIRMED: completion copies the preceding event time; time resets between levels.')

  const phase = load('src/engine/snake/snakeStepPhase.ts', {})
  phase.setPendingSnakeHead({ snakeHeadCoordX: 2, snakeHeadCoordY: 2, snakeHeadStepX: 1, snakeHeadStepY: 0 })
  phase.queueSnakeDirection([0, 1])
  phase.queueSnakeDirection([-1, 0])
  assert.equal(phase.hasSnakeDirectionQueueCapacity(), false)
  phase.clearPendingSnakeHead()
  assert.equal(phase.consumeQueuedSnakeDirection(), null)
  console.log('CONFIRMED: pending directions can be cleared without protocol events.')

  function countBoundaries(frames) {
    const position = load('src/engine/snake/setSnakePosition.ts', {
      '../time/isTimer': { checkTimerWorking: () => true },
      '../time/timerStepPerLevel': { getTimerStep: () => 1 },
    })
    position.resetSnakePositionCounter()
    let boundaries = 0
    for (let frame = 0; frame < frames; frame++) {
      const next = position.setSnakePosition({ counterX: 1, counterY: 0 })
      if (next.counterX === 0) boundaries++
    }
    return boundaries
  }
  const lowFps = countBoundaries(60), highFps = countBoundaries(120)
  assert.notEqual(lowFps, highFps)
  console.log(`CONFIRMED: boundary counter depends on frames (60 calls: ${lowFps}; 120 calls: ${highFps}), not elapsed milliseconds.`)

  let releaseAuth, inserted, training = false
  const auth = new Promise(resolve => { releaseAuth = resolve })
  const supabase = {
    auth: { getUser: () => auth },
    from: () => ({ insert: async row => {
      inserted = JSON.parse(JSON.stringify(row))
      return { error: null }
    } }),
  }
  const repository = load('src/services/gameSessionRepository.ts', {
    './supabaseClient': { getSupabaseClient: () => supabase },
    '../engine/levels/levels.json': [{ bonuses: [] }, { bonuses: [] }],
    '../engine/training/trainingMode': { isTrainingMode: () => training },
    '../engine/protocol/observationJournal': { getObservationSnapshot: () => null },
  })
  const events = [
    { time: 0, name: 'start level', value: 1 },
    { time: 100, name: 'food eaten', value: 1 },
    { time: 100, name: 'apple time efficiency', value: 'overrun:1.5;playerMs:150;idealMs:100' },
    { time: 100, name: 'level is complete', value: 1 },
  ]
  const params = {
    levelNumber: 1, status: 'completed', score: 1, maxScore: 1, protocol: events,
  }
  const pending = repository.saveGameSession(params)
  const expectedSnapshot = JSON.parse(JSON.stringify(events))
  events[1].name = 'mutated after save'
  events.push({ time: 0, name: 'start level', value: 2 })
  events.push({ time: 50, name: 'food eaten', value: 1 })
  events.push({ time: 50, name: 'apple time efficiency', value: 'overrun:8' })
  params.levelNumber = 2
  params.maxScore = 99
  training = true
  releaseAuth({ data: { user: { id: 'audit-user' } }, error: null })
  await pending
  assert.equal(inserted.level_number, 1)
  assert.equal(inserted.score, 1)
  assert.equal(inserted.max_score, 1)
  assert.equal(inserted.game_mode, 'classic')
  assert.equal(inserted.apple_time_overrun_avg, 1.5)
  assert.equal(inserted.apple_time_overrun_count, 1)
  assert.deepEqual(inserted.protocol, expectedSnapshot)
  assert.equal(events.length, 7, 'saving must not trim the live protocol')
  assert.equal(events[1].name, 'mutated after save', 'saving must not rewrite live events')
  console.log('PASS: save captures protocol entries, parameters and mode before auth; later mutations cannot change the saved level.')

  // Older stored protocols may already contain following-level events.
  events[1].name = 'food eaten'
  const liveBefore = JSON.stringify(events)
  await repository.saveGameSession({ ...params, levelNumber: 1, maxScore: 1 })
  assert.deepEqual(inserted.protocol, expectedSnapshot)
  assert.equal(inserted.score, 1)
  assert.equal(inserted.apple_time_overrun_count, 1)
  assert.equal(JSON.stringify(events), liveBefore)
  console.log('PASS: following-level events are excluded even when present before saving; source protocol stays intact.')

  const storedRow = { ...inserted, id: 'stored-audit', protocol: events, created_at: '2026-12-07T00:00:00Z' }
  supabase.from = () => ({ select: () => ({ order: () => ({ limit: async () => ({ data: [storedRow], error: null }) }) }) })
  const history = await repository.listGameSessions()
  assert.equal(history.sessions[0].score, 1)
  assert.equal(history.sessions[0].lastAppleEfficiency.overrun, 1.5)
  console.log('PASS: history score and last-apple details use only the requested level in older cumulative protocols.')

  let finishSave, reloaded = 0, currentLevel = 1, localSnapshot, saveErrors = 0
  let winningSave = new Promise(resolve => { finishSave = resolve })
  const complete = load('src/engine/protocol/levelComplete.tsx', {
    '../time/isTimer': { checkTimerWorking: () => false, stopTimer() {} },
    '../levels/currentLevel': { getCurrentLevel: () => currentLevel, setCurrentLevel: value => { currentLevel = value } },
    '../levels/maxLevel': { getMaxLevel: () => 1 },
    './protocol': { getProtocol: () => events, addEvent: event => events.push({ time: 100, ...event }) },
    '../events/setInitialLevelOfGame': { default: () => {} },
    '../scores/scores': { getScores: () => 1 },
    '../scores/maxScoresPerLevel': { getMaxScores: () => 1 },
    '../bonuses/bonusesPerLevel': { setBonuses() {} },
    '../../store/menuStore': { useMenuStore: { getState: () => ({ toggleModal() {}, selectTitleMenu() {} }) } },
    '../../services/gameSessionRepository': { saveGameSession: () => winningSave },
    './observeWorld': { observeWorld() {} },
    './observationJournal': { finishObservation() {} },
  }, {
    localStorage: { setItem: (key, value) => { localSnapshot = value } },
    location: { reload: () => { reloaded++ } },
    console: { ...console, error: () => { saveErrors++ } },
  })
  complete.default()
  assert.equal(reloaded, 0, 'victory must not unload while save is pending')
  assert(localSnapshot, 'local fallback must be written before save completes')
  finishSave()
  await winningSave
  await Promise.resolve()
  assert.equal(reloaded, 1)
  console.log('PASS: victory keeps the local fallback and waits for the save before reloading.')
  let failSave
  winningSave = new Promise((resolve, reject) => { failSave = reject })
  currentLevel = 1
  complete.default()
  assert.equal(reloaded, 1)
  failSave(new Error('Simulated network failure'))
  await Promise.resolve()
  assert.equal(saveErrors, 1)
  assert.equal(reloaded, 2)
  assert(localSnapshot)
  console.log('PASS: a rejected victory save is handled and retains the local fallback.')
  console.log('PASS: save regressions fixed; remaining diagnostics still confirm replay limitations.')
}

main().catch(error => { console.error(error); process.exitCode = 1 })
