import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { createClient } from '@supabase/supabase-js'
import { buildPlan } from '../src/lib/chat/plan.ts'
import { createFinancialReads } from '../src/lib/chat/financialReads.ts'
import { commitPlan, receiptCard } from '../src/lib/chat/financialWrites.ts'

const schemaUrl = new URL('../supabase/schema.sql', import.meta.url)
const migrationUrl = new URL('../supabase/migrations/005_chat_engine.sql', import.meta.url)
const maintenanceMigrationUrl = new URL('../supabase/migrations/006_asset_maintenance.sql', import.meta.url)
const chatMaintenanceMigrationUrl = new URL('../supabase/migrations/007_chat_asset_maintenance.sql', import.meta.url)

test('financial migration commits real rows, rolls back errors and scopes requests', async t => {
  const db = new PGlite({ extensions: { pgcrypto } })
  t.after(() => db.close())
  const alice = randomUUID()
  const bob = randomUUID()
  await db.exec(`
    create role authenticated;
    create role anon;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
  `)
  await db.query('insert into auth.users values ($1), ($2)', [alice, bob])
  const schema = await readFile(schemaUrl, 'utf8')
  const migration = await readFile(migrationUrl, 'utf8')
  const maintenanceMigration = await readFile(maintenanceMigrationUrl, 'utf8')
  const chatMaintenanceMigration = await readFile(chatMaintenanceMigrationUrl, 'utf8')
  const [preChatMaintenance, includedChatMaintenance] = schema.split('-- Chat asset maintenance (migration 007)\n')
  const [preMaintenance, includedMaintenance] = preChatMaintenance.split('-- Asset maintenance (migration 006)\n')
  const [baseline, includedMigration] = preMaintenance.split('-- Finara AI Engine V2 (migration 005)\n')
  assert.equal(includedMigration, migration)
  assert.equal(includedMaintenance, maintenanceMigration)
  assert.equal(includedChatMaintenance, chatMaintenanceMigration)
  await db.exec(baseline)
  await db.exec(migration)
  await db.exec('grant select, insert, update, delete on all tables in schema public to authenticated')
  await db.exec(maintenanceMigration)
  await db.exec(chatMaintenanceMigration)
  await db.exec('set role authenticated')
  const as = user => db.query("select set_config('request.jwt.claim.sub', $1, false)", [user])
  const session = randomUUID()
  const add = (note, amount = 25_000, type = 'expense', more = {}) => ({
    name: 'add_transaction', args: { note, amount, type, category: 'Makanan & Minuman', date: '2026-07-09', ...more },
  })
  async function commit(operations, { request = randomUUID(), key = request, room = session, mode = 'execute' } = {}) {
    const { rows } = await db.query('select commit_finara_turn($1, $2, $3, $4, $5, $6) as result',
      [room, request, key, JSON.stringify(operations), mode, 'result'])
    return rows[0].result
  }
  const transactions = () => db.query('select amount, id, note, deleted_at from transactions order by amount')

  await as(alice)
  const request = randomUUID()
  const batch = [add('kopi'), add('gaji', 1_500_000, 'income')]
  const first = await commit(batch, { request })
  assert.equal(first.planned_count, 2)
  assert.equal(new Set(first.receipts.map(receipt => receipt.operation_id)).size, 2)
  assert.deepEqual((await transactions()).rows.map(row => row.amount), [25000, 1500000])

  // A network interruption after commit can leave identical retry requests.
  const replay = await commit([add('replanned by provider')], { request })
  assert.equal(replay.replayed, true)
  assert.deepEqual(replay.receipts, first.receipts)
  assert.equal((await transactions()).rows.length, 2)
  await assert.rejects(commit(batch, { request, key: 'unrelated message' }), { code: '22023' })

  const missing = randomUUID()
  await assert.rejects(commit([add('rolled back'), { name: 'delete_transaction', args: { id: missing } }]), { code: 'P0002' })
  assert.equal((await transactions()).rows.length, 2)

  const coffee = first.receipts[0].row
  const remove = [{ name: 'delete_transaction', args: { id: coffee.id }, expected: coffee }]
  const staged = await commit(remove, { mode: 'propose' })
  assert.equal(staged.pending, true)
  assert.equal(staged.receipts.length, 0)
  await as(bob)
  assert.equal((await transactions()).rows.length, 0)
  assert.equal((await commit([], { mode: 'confirm' })).receipts.length, 0)
  await assert.rejects(commit(remove), { code: 'P0002' })
  assert.equal((await db.query('select count(*)::int as n from chat_engine_turns')).rows[0].n, 1)

  await as(alice)
  const removed = await commit([], { mode: 'confirm' })
  assert.equal(removed.receipts[0].row.id, coffee.id)
  assert.equal(removed.receipts[0].action, 'deleted')
  assert.ok((await transactions()).rows[0].deleted_at)
  assert.equal((await commit([], { mode: 'confirm' })).receipts.length, 0)
  await assert.rejects(commit(remove), { code: 'P0002' })
  const undo = [{ name: 'undo_transaction', args: { id: removed.receipts[0].operation_id } }]
  assert.equal((await commit(undo)).receipts[0].row.deleted_at, null)

  const goal = (await commit([{ name: 'add_goal', args: { name: 'Dana darurat', target_amount: 500_000 } }])).receipts[0].row
  const deposit = amount => ({ name: 'deposit_goal', args: { id: goal.id, amount } })
  await Promise.all([commit([deposit(20_000)]), commit([deposit(30_000)], { room: randomUUID() })])
  assert.equal((await db.query('select current_amount from goals')).rows[0].current_amount, 50_000)

  const budget = await commit([{ name: 'set_budget', args: { category: 'Makanan & Minuman', limit_amount: 50_000, month: '2026-07' } }])
  assert.equal(budget.receipts[0].row.used, 25_000)
  const august = await commit([{ name: 'set_budget', args: { category: 'Makanan & Minuman', limit_amount: 50_000, month: '2026-08' } }])
  assert.equal(august.receipts[0].row.used, 0)

  const duplicate = add('makan', 22_000, 'expense', { receipt_key: 'same-ocr' })
  await commit([duplicate])
  await assert.rejects(commit([duplicate]), { code: '23505' })

  const debt = (await commit([{ name: 'add_debt', args: { person: 'Budi', amount: 10_000, type: 'owe' } }])).receipts[0].row
  await commit([{ name: 'add_debt', args: { person: 'Budianto', amount: 20_000, type: 'owe' } }])
  await commit([{ name: 'settle_debt', args: { id: debt.id } }])
  const { rows } = await db.query('select person, settled from debts order by person')
  assert.deepEqual(rows, [{ person: 'Budi', settled: true }, { person: 'Budianto', settled: false }])

  const adapter = { rpc: async (_name, args) => {
    try {
      const { rows } = await db.query('select commit_finara_turn($1, $2, $3, $4, $5, $6, $7, $8, $9) as result', [
        args.p_session, args.p_request, args.p_input_key, JSON.stringify(args.p_operations),
        args.p_mode, args.p_reply, args.p_source, args.p_navigation, JSON.stringify(args.p_reads),
      ])
      return { data: rows[0].result }
    } catch (error) { return { error } }
  } }
  const providerTurns = [
    { calls: [add('sate', 30_000), add('bonus', 75_000, 'income')].map(op => ({
      id: randomUUID(), name: op.name, args: JSON.stringify(op.args),
    })), text: '' },
    { calls: [], text: JSON.stringify({ intents: ['record'], expected_writes: 2, reply: 'rencana' }) },
  ]
  const plan = await buildPlan({ input: 'catat sate Rp 30.000 dan bonus 75k', messages: [],
    complete: async () => providerTurns.shift(), now: new Date('2026-07-09Z'),
    signal: new AbortController().signal, read: async () => assert.fail('Unexpected read'),
  })
  const result = await commitPlan(adapter, { userId: alice, session, request: randomUUID(), inputKey: 'evaluation' }, plan)
  const actual = (await transactions()).rows.filter(row => ['sate', 'bonus'].includes(row.note))
  assert.deepEqual(result.receipts.map(receipt => receiptCard(receipt).data.id), actual.map(row => row.id))
  assert.deepEqual(actual.map(row => row.amount), [30_000, 75_000])

  // A staged deletion cannot apply if another session corrected the record.
  await commit(remove, { mode: 'propose' })
  await commit([{ name: 'update_transaction', args: { id: coffee.id, amount: 27_000 } }], { room: randomUUID() })
  await assert.rejects(commit([], { mode: 'confirm' }), { code: 'P0002' })
  const changed = (await transactions()).rows.find(row => row.id === coffee.id)
  assert.equal(changed.amount, 27_000)
  assert.equal(changed.deleted_at, null)

  await t.test('maintenance rolls back atomically and links each expense once', async () => {
    const createAsset = async (name, type) => (await commit([
      { name: 'add_asset', args: { name, type, value: 100_000_000 } },
    ])).receipts[0].row.id
    const vehicle = await createAsset('Mobil', 'vehicle')
    const home = await createAsset('Rumah', 'property')
    const bank = await createAsset('Tabungan', 'bank')
    await db.query("update assets set purchased_on = '2026-06-01', purchase_price = 120000000 where id = $1", [vehicle])
    const read = async (asset, { available = false, query = '', offset = 0 } = {}) =>
      (await db.query('select get_asset_maintenance($1, $2, $3, $4) as result',
        [asset, offset, available, query])).rows[0].result
    const record = async (asset, { category = 'routine', request = randomUUID(), key = request, transaction = null, expense = null, provider = null, odometer = null } = {}) =>
      (await db.query('select record_asset_maintenance($1, $2, $3, $4, $5, $6, $7, $8) as id',
        [asset, category, request, key, transaction, expense && JSON.stringify(expense), provider, odometer])).rows[0].id
    const oldExpense = (await commit([add('ban lama', 200_000, 'expense', { date: '2026-05-12', category: 'Transportasi' })]))
      .receipts[0].row.id
    assert.deepEqual((await read(vehicle, { available: true, query: 'ban lama' })).entries.map(row => row.transaction_id), [oldExpense])
    assert.ok((await read(vehicle, { available: true })).entries.some(row => row.transaction_id === oldExpense))

    const service = { amount: 450_000, note: 'ganti oli', date: '2026-07-09', category: 'Transportasi' }
    const request = randomUUID()
    await assert.rejects(record(vehicle, { category: 'invalid category', expense: service }), { code: '23514' })
    assert.equal((await transactions()).rows.filter(row => row.note === 'ganti oli').length, 0)
    assert.equal(await record(vehicle, { request, expense: service, provider: 'Bengkel', odometer: 24000 }), request)
    assert.equal(await record(vehicle, { request, expense: service, provider: 'Bengkel', odometer: 24000 }), request)
    await assert.rejects(record(vehicle, { request, key: 'changed', expense: service }), { code: '22023' })
    assert.equal((await transactions()).rows.filter(row => row.note === 'ganti oli').length, 1)

    const oldLink = await record(vehicle, { category: 'tires', transaction: oldExpense })
    await assert.rejects(record(home, { transaction: oldExpense }), { code: 'P0409' })
    await assert.rejects(record(bank, { expense: service }), { code: 'P0002' })
    const history = await read(vehicle)
    assert.equal(history.purchase_price, 120_000_000)
    assert.equal(history.total, 450_000)
    assert.deepEqual(history.entries.map(({ amount, odometer }) => [amount, odometer]), [[450_000, 24000], [200_000, null]])
    assert.equal((await read(vehicle, { offset: 2 })).total, 450_000)
    assert.equal((await read(vehicle, { available: true, query: 'ban lama' })).entries.length, 0)

    const roof = (await commit([add('atap bocor', 700_000, 'expense', { category: 'Rumah' })])).receipts[0].row.id
    await record(home, { category: 'repair', transaction: roof })
    assert.equal((await read(home)).total, 700_000)
    await commit([{ name: 'update_transaction', args: { id: roof, amount: 750_000 } }])
    assert.equal((await read(home)).total, 750_000)
    await commit([{ name: 'delete_transaction', args: { id: roof } }])
    assert.equal((await read(home)).total, 0)

    await as(bob)
    const bobsHome = await createAsset('Rumah Bob', 'property')
    await assert.rejects(read(home), { code: 'P0002' })
    await assert.rejects(record(bobsHome, { transaction: oldExpense }), { code: 'P0002' })
    assert.equal((await db.query('select * from asset_maintenance')).rows.length, 0)
    await as(alice)

    await db.query('update asset_maintenance set unlinked_at = now() where id = $1', [oldLink])
    assert.equal((await read(vehicle)).entries.length, 1)
    assert.equal((await transactions()).rows.filter(row => row.id === oldExpense).length, 1)
    await record(home, { category: 'parts', transaction: oldExpense })
    await commit([{ name: 'delete_asset', args: { id: home } }])
    assert.equal((await read(vehicle, { available: true, query: 'ban lama' })).entries.length, 1)
  })

  await t.test('chat saves maintenance receipts, reuses existing expenses and rejects stale selections', async () => {
    const asset = (await commit([{ name: 'add_asset', args: { name: 'Rumah chat', type: 'property', value: 0 } }])).receipts[0].row
    const roof = (await commit([add('cat atap', 120_000, 'expense', { category: 'Rumah' })])).receipts[0].row
    const record = { name: 'record_asset_maintenance', args: {
      asset_id: asset.id, category: 'repair', note: 'ganti keran', amount: 60_000, date: '2026-07-09',
    } }
    const link = { name: 'record_asset_maintenance', args: {
      asset_id: asset.id, category: 'renovation', transaction_id: roof.id,
    }, expected: roof }
    const callKey = { userId: alice, session, request: randomUUID(), inputKey: 'chat-maintenance' }
    const requestPlan = { mode: 'execute', operations: [record, link], reply: '' }
    const outcome = await commitPlan(adapter, callKey, requestPlan)
    assert.deepEqual(outcome.receipts.map(receipt => {
      const card = receiptCard(receipt)
      return [card.kind, card.data.asset_name, card.data.amount, card.data.linked]
    }), [['maintenance', asset.name, 60000, false], ['maintenance', asset.name, 120000, true]])
    assert.equal(outcome.receipts[1].row.transaction_id, roof.id)
    assert.equal((await commitPlan(adapter, callKey, requestPlan)).replayed, true)
    const newExpense = (await db.query("select id, source, category from transactions where note = 'ganti keran'")).rows
    assert.deepEqual(newExpense, [{ id: outcome.receipts[0].row.transaction_id, source: 'chat', category: 'Rumah' }])
    await assert.rejects(commit([{ ...link, expected: undefined }]), { code: '22023' })
    await assert.rejects(commit([record, link]), { code: 'P0409' })
    assert.equal((await db.query("select count(*)::int as count from transactions where note = 'ganti keran'")).rows[0].count, 1)
    await commit([{ name: 'update_transaction', args: { id: roof.id, amount: 125_000 } }])
    await assert.rejects(commit([link]), { code: 'P0002' })
    const readClient = createClient('https://fixture.invalid', 'test-key', {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: async (input, init) => {
        const url = new URL(input)
        if (url.pathname === '/rest/v1/assets') {
          assert.equal(url.searchParams.get('id'), 'eq.' + asset.id)
          assert.equal(url.searchParams.get('user_id'), 'eq.' + alice)
          return Response.json([asset])
        }
        assert.equal(url.pathname, '/rest/v1/rpc/get_asset_maintenance')
        const args = JSON.parse(init.body)
        const { rows } = await db.query('select get_asset_maintenance($1, $2, $3, $4) as result',
          [args.p_asset_id, args.p_offset, args.p_available, args.p_query])
        return Response.json(rows[0].result)
      } },
    })
    const summary = await createFinancialReads(readClient, alice, session, new Date('2026-07-09Z'))
      .read('get_asset_maintenance', { asset_id: asset.id })
    assert.equal(summary.data.total, 185_000)
    assert.equal(summary.cards[0].kind, 'maintenance')
    assert.equal(summary.cards[0].data.asset_name, asset.name)
  })

  await as('')
  await assert.rejects(commit([add('unauthenticated')]), { code: '42501' })
})
