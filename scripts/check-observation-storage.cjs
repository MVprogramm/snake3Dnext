// Real repository with an in-memory Supabase stub. No external database writes.
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript')
const assert = require('node:assert/strict')
const clone = value => JSON.parse(JSON.stringify(value))
const legacy = [{ time: 0, name: 'start level', value: 1 }, { time: 50, name: 'food eaten', value: 1 }]
const initial = { version: 1, id: 'attempt-one', level: 1, legacyStartIndex: 0,
  configuration: {}, status: 'completed', records: [{ seq: 0, changes: { head: [1, 1, 1, 0] } }] }
let journal = clone(initial), user = 'owner', authGate, configured = true
let upsertError = null, insertCount = 0, upsertCount = 0, selectCount = 0
const rows = [], warnings = [], errors = []
const supabase = {
  auth: { getUser: async () => authGate ? await authGate : { data: { user: user ? { id: user } : null }, error: null } },
  from(table) {
    assert.equal(table, 'game_sessions')
    return {
      async insert(row) {
        insertCount++
        rows.push({ ...clone(row), id: `row-${rows.length + 1}` })
        return { error: null }
      },
      async upsert(row, options) {
        upsertCount++
        assert.equal(options.onConflict, 'user_id,client_attempt_id')
        if (upsertError) return { error: upsertError }
        const existing = rows.find(item => item.user_id === row.user_id && item.client_attempt_id === row.client_attempt_id)
        if (existing) Object.assign(existing, clone(row))
        else rows.push({ ...clone(row), id: `row-${rows.length + 1}` })
        return { error: null }
      },
      select(fields) {
        selectCount++
        assert.equal(fields, 'observation_protocol')
        const filters = {}
        const query = {
          eq(key, value) { filters[key] = value; return query },
          async maybeSingle() {
            assert.equal(filters.user_id, user, 'read must explicitly restrict the authenticated owner')
            const row = rows.find(item => item.id === filters.id && item.user_id === filters.user_id)
            return { data: row ? { observation_protocol: row.observation_protocol ?? null } : null, error: null }
          },
        }
        return query
      },
    }
  },
}
const dependencies = {
  './supabaseClient': { getSupabaseClient: () => configured ? supabase : null },
  '../engine/levels/levels.json': [{ bonuses: [] }],
  '../engine/training/trainingMode': { isTrainingMode: () => false },
  '../engine/protocol/observationJournal': { getObservationSnapshot: () => journal ? clone(journal) : null },
}
const code = ts.transpileModule(fs.readFileSync('src/services/gameSessionRepository.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText
const repository = {}
vm.runInNewContext(code, { exports: repository, require(name) {
  assert(Object.hasOwn(dependencies, name), name)
  return dependencies[name]
}, console: { warn: (...args) => warnings.push(args), error: (...args) => errors.push(args) } })

async function main() {
  let release
  authGate = new Promise(resolve => { release = resolve })
  const params = { levelNumber: 1, status: 'completed', score: 1, maxScore: 1, protocol: clone(legacy) }
  const pending = repository.saveGameSession(params)
  journal.level = 2
  journal.records[0].changes.head[0] = 999
  params.protocol.push({ time: 0, name: 'start level', value: 2 })
  release({ data: { user: { id: user } }, error: null })
  await pending
  authGate = null
  assert.equal(rows.length, 1)
  assert.deepEqual(rows[0].observation_protocol, initial)
  assert.deepEqual(rows[0].protocol, legacy, 'legacy protocol must remain an array without observation events')
  assert.equal(rows[0].client_attempt_id, initial.id)
  console.log('PASS: closed journal and legacy protocol are captured before auth and saved in separate fields of one row.')

  journal = clone(initial)
  await repository.saveGameSession({ ...params, protocol: clone(legacy) })
  assert.equal(rows.length, 1)
  assert.equal(upsertCount, 2)
  const loaded = await repository.getGameSessionObservation(rows[0].id)
  assert.deepEqual(clone(loaded.observation), initial)
  user = 'another-owner'
  assert.equal((await repository.getGameSessionObservation(rows[0].id)).observation, null)
  user = 'owner'
  console.log('PASS: repeated attempt replaces the same row; selected-session loading restricts the authenticated owner.')

  for (const candidate of [null, { ...initial, level: 2 }, { ...initial, legacyStartIndex: 8 }, { ...initial, status: 'recording' }]) {
    journal = candidate
    const count = upsertCount
    await repository.saveGameSession({ ...params, protocol: clone(legacy) })
    assert.equal(upsertCount, count, 'stale, foreign-level or active journals must not attach')
    assert.equal(rows.at(-1).observation_protocol, undefined)
  }
  const oldRow = rows.at(-1)
  assert.equal((await repository.getGameSessionObservation(oldRow.id)).observation, null)
  console.log('PASS: stale/active journals are excluded and older sessions without journals remain readable.')

  journal = clone(initial)
  upsertError = { code: 'PGRST204', message: "Could not find the 'observation_protocol' column" }
  const beforeFallback = insertCount
  await repository.saveGameSession({ ...params, protocol: clone(legacy) })
  assert.equal(insertCount, beforeFallback + 1)
  assert.equal(rows.at(-1).observation_protocol, undefined)
  assert.equal(warnings.length, 1)
  assert.deepEqual(journal, initial, 'schema fallback must not consume the local journal')
  upsertError = { code: 'NETWORK', message: 'Network connection lost' }
  const beforeNetwork = insertCount
  await repository.saveGameSession({ ...params, protocol: clone(legacy) })
  assert.equal(insertCount, beforeNetwork, 'ambiguous failures must not create a second legacy row')
  assert.equal(errors.length, 1)
  upsertError = null
  console.log('PASS: missing-migration fallback preserves legacy saves; transport errors do not trigger duplicate inserts.')

  const writeCount = upsertCount + insertCount
  const readCount = selectCount
  user = null
  await repository.saveGameSession({ ...params, protocol: clone(legacy) })
  assert.equal((await repository.getGameSessionObservation('any')).observation, null)
  configured = false
  await repository.saveGameSession({ ...params, protocol: clone(legacy) })
  assert.equal((await repository.getGameSessionObservation('any')).observation, null)
  assert.equal(upsertCount + insertCount, writeCount)
  assert.equal(selectCount, readCount)
  console.log('PASS: guests and an unconfigured client do not read or write server observations.')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
