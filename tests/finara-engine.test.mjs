import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import { buildPlan, PlanError } from '../src/lib/chat/plan.ts'
import { buildHistoryWindow, replaceCardsWithReferences } from '../src/lib/chat/historyWindow.ts'
import { getMonthKey, getMonthRange, getPeriodRange } from '../src/lib/utils/date.ts'
import { reconcileReceipt } from '../src/lib/chat/receipt.ts'
import { readChatEvents } from '../src/lib/chat/sse.ts'
import { receiptCard, encodeCard } from '../src/lib/chat/financialWrites.ts'

const now = new Date('2026-07-31T17:05:00Z')
const call = (name, args) => ({ id: randomUUID(), name, args: JSON.stringify(args) })
const toolRound = (...calls) => ({ calls, text: '' })
const reply = (intents, expected_writes, reply = '') => ({ calls: [], text: JSON.stringify({ intents, expected_writes, reply }) })
const expense = (amount, note) => call('add_transaction', { amount, note, type: 'expense', category: 'Makanan & Minuman' })
const income = (amount, note) => call('add_transaction', { amount, note, type: 'income', category: 'Gaji' })

function plan(input, rounds, options = {}) {
  let index = 0
  return buildPlan({
    input, messages: [], now, signal: new AbortController().signal,
    read: async () => { throw new Error('Unexpected read') },
    complete: async () => rounds[index++] ?? assert.fail('Unexpected provider call'),
    ...options,
  })
}

test('WIB month rollover, leap-day and inclusive seven-day range', () => {
  assert.equal(getMonthKey(now), '2026-08')
  assert.deepEqual(getPeriodRange('week', now), { start: '2026-07-26', end: '2026-08-01' })
  assert.deepEqual(getMonthRange('2024-02'), { start: '2024-02-01', end: '2024-02-29' })
})

const evaluation = [
  { input: 'catat makan Rp 25.000, belanja 50000.', amounts: [25000, 50000], tools: [expense(25000, 'makan'), expense(50000, 'belanja')] },
  { input: 'td jajn kopi 25rb', amounts: [25000], tools: [expense(25000, 'kopi')] },
  { input: 'gaj masuk 1,5jt, jajan 25rb, sama bensin 100k', amounts: [1500000, 25000, 100000],
    tools: [income(1500000, 'gaji'), expense(25000, 'jajan'), expense(100000, 'bensin')] },
  { input: '2 kopi @25rb, total 50rb', amounts: [50000], tools: [expense(50000, '2 kopi')] },
  { input: 'bayar 100k total buat dua orang', amounts: [100000], tools: [expense(100000, 'makan bersama')] },
  { input: 'kemarin jajan 25rb', amounts: [25000], date: '2026-07-31', tools: [
    call('add_transaction', { amount: 25000, date: '2026-07-31', type: 'expense', category: 'Makanan & Minuman' }),
  ] },
]
for (const fixture of evaluation) {
  test('evaluation: ' + fixture.input, async () => {
    const result = await plan(fixture.input, [toolRound(...fixture.tools), reply(['record'], fixture.amounts.length)])
    assert.equal(result.mode, 'execute')
    assert.deepEqual(result.operations.map(operation => operation.args.amount), fixture.amounts)
    assert.equal(result.operations[0].args.date, fixture.date ?? '2026-08-01')
  })
}

test('never forward a false completion or a model-authored financial card', async () => {
  const fence = String.fromCharCode(96).repeat(3)
  const result = await plan('catat kopi 25rb', [reply(['query'], 0,
    'Sudah aku catat.\n' + fence + 'card:transaction\n{"amount":25000}\n' + fence)])
  assert.equal(result.reply, 'Belum ada perubahan data.')
  assert.equal(result.operations.length, 0)
})

test('a malformed or incomplete batch is rejected before database execution', async () => {
  await assert.rejects(plan('kopi 25rb, bensin 50rb', [toolRound(expense(25000, 'kopi')), reply(['record'], 1)]), PlanError)
  await assert.rejects(plan('kopi 25rb, bensin 50rb', [
    toolRound(expense(25000, 'kopi'), expense(50000.1, 'bensin')), reply(['record'], 2),
  ]), PlanError)
  await assert.rejects(plan('catat kopi', [toolRound(expense(25000, 'kopi')), reply(['record'], 2)]), PlanError)
  await assert.rejects(plan('catat kopi Rp 25.000', [toolRound(expense(50000, 'kopi')), reply(['record'], 1)]), PlanError)
  await assert.rejects(plan('catat kopi', [toolRound(expense(25000, 'kopi')), { text: 'bad JSON', calls: [] }]), PlanError)
})

test('negation, hypothetical and mixed actual scenarios', async () => {
  for (const input of ['jangan catat kopi 25rb', 'misalnya beli kopi 25rb']) {
    const result = await plan(input, [toolRound(expense(25000, 'kopi')), reply(['record'], 1)])
    assert.equal(result.operations.length, 0)
  }
  const mixed = await plan('catat kopi 25rb, bensin 50rb cuma contoh', [
    toolRound(expense(25000, 'kopi')), reply(['record', 'hypothetical'], 1),
  ])
  assert.equal(mixed.operations.length, 1)
})

test('corrections require fresh scoped IDs and deletion requires confirmation', async () => {
  const id = randomUUID()
  const row = { id, note: 'kopi', amount: 25_000 }
  const read = async () => ({ data: { transactions: [row] } })
  const find = toolRound(call('get_transactions', { description: 'kopi' }))
  const update = toolRound(call('update_transaction', { id, amount: 30_000 }))
  const remove = toolRound(call('delete_transaction', { id }))
  await assert.rejects(plan('ubah kopi jadi 30rb', [update, reply(['correct'], 1)], { read }), PlanError)
  const corrected = await plan('ubah kopi jadi 30rb', [find, update, reply(['correct'], 1)], { read })
  assert.equal(corrected.operations[0].expected, row)
  const staged = await plan('hapus kopi', [find, remove, reply(['correct'], 1)], { read })
  assert.equal(staged.mode, 'propose')
  assert.equal(staged.operations[0].args.id, id)
  assert.equal((await plan('ya', [])).mode, 'confirm')
  const ambiguous = await plan('hapus kopi', [find, reply(['clarify'], 0, 'Kopi yang tanggal berapa?')],
    { read: async () => ({ data: { transactions: [row, { ...row, id: randomUUID() }], truncated: true } }) })
  assert.equal(ambiguous.operations.length, 0)
  assert.match(ambiguous.reply, /tanggal/)
  await assert.rejects(plan('hapus kopi', [find, remove, reply(['correct'], 1)], {
    read: async () => ({ data: { transactions: [row, { ...row, id: randomUUID() }] } }),
  }), PlanError)
})

test('DB failures and tool-round limits fail before commit', async () => {
  const find = toolRound(call('get_transactions', {}))
  const result = await plan('berapa transaksi?', [find, reply(['query'], 0)])
  assert.match(result.reply, /belum bisa dibaca/)
  await assert.rejects(plan('catat kopi', Array.from({ length: 6 }, () => toolRound(expense(25000, 'kopi')))), PlanError)
})

test('maintenance chat resolves one asset and one existing expense before linking', async () => {
  const car = { id: randomUUID(), name: 'Mobil', type: 'vehicle' }
  const service = { id: randomUUID(), type: 'expense', amount: 450_000, note: 'ganti oli', movement: 'ordinary' }
  const find = toolRound(call('get_assets', { type: 'vehicle', maintenance_only: true }),
    call('get_transactions', { description: service.note, type: 'expense' }))
  const write = toolRound(call('record_asset_maintenance', { asset_id: car.id, category: 'routine', transaction_id: service.id }))
  const read = async name => ({ data: name === 'get_assets' ? { assets: [car] } : { transactions: [service] } })
  const result = await plan('hubungkan transaksi ganti oli ke mobil', [find, write, reply(['record'], 1)], { read })
  assert.equal(result.operations[0].expected, service)
  assert.equal(result.operations[0].args.amount, undefined)
  await assert.rejects(plan('hubungkan transaksi ganti oli ke mobil', [find, write, reply(['record'], 1)], {
    read: async name => name === 'get_assets' ? read(name) : { data: { transactions: [service, { ...service, id: randomUUID() }] } },
  }), PlanError)
  await assert.rejects(plan('hubungkan transaksi ganti oli ke mobil', [write, reply(['record'], 1)], { read }), PlanError)
})

test('maintenance chat validates asset categories and avoids duplicating a new expense', async () => {
  const home = { id: randomUUID(), name: 'Rumah', type: 'property' }
  const options = { read: async () => ({ data: { assets: [home] } }) }
  const find = toolRound(call('get_assets', { type: 'property', maintenance_only: true }))
  const record = { asset_id: home.id, category: 'repair', amount: 350_000, note: 'betulin atap' }
  const prompt = 'catat betulin atap rumah 350rb'
  const result = await plan(prompt, [find, toolRound(call('record_asset_maintenance', record)), reply(['record'], 1)], options)
  assert.equal(result.operations[0].args.date, '2026-08-01')
  for (const invalid of [{ category: 'tires' }, { date: '2026-08-02' }, { amount: 50_000 }, { odometer: 40_000 }]) {
    await assert.rejects(plan(prompt, [find, toolRound(call('record_asset_maintenance', { ...record, ...invalid })),
      reply(['record'], 1)], options), PlanError)
  }
  await assert.rejects(plan(prompt, [find, toolRound(call('record_asset_maintenance', record), expense(350_000, record.note)),
    reply(['record'], 2)], options), PlanError)
})

test('receipt totals reconcile without treating tender and change as expenses', async () => {
  const text = 'Subtotal 25.000\nDiskon 5.000\nPPN 2.000\nGrand Total Rp 22.000\nTunai 50.000\nKembalian 28.000'
  assert.deepEqual(reconcileReceipt(text), { ok: true, total: 22000 })
  assert.equal(reconcileReceipt(text.replace('22.000', '27.000')).ok, false)
  assert.equal(reconcileReceipt('Subtotal 20.000\nTunai 50.000').ok, false)
  const bad = await plan('struk', [], { receiptText: text.replace('22.000', '77.000') })
  assert.equal(bad.operations.length, 0)
  const staged = await plan('struk', [toolRound(expense(22000, 'makan')), reply(['record'], 1)], {
    receiptText: text, receiptKey: 'receipt-fingerprint',
  })
  assert.equal(staged.mode, 'propose')
  assert.equal(staged.operations[0].args.receipt_key, 'receipt-fingerprint')
})

test('SSE reassembles split UTF-8 and CRLF frames and handles each event', async () => {
  const session_id = randomUUID()
  const events = [
    { type: 'text', content: 'Rp 25.000 ☕' }, { type: 'data_changed' },
    { type: 'warning', message: 'Riwayat gagal' }, { type: 'done', session_id },
    { type: 'navigate', page: '/transactions' }, { type: 'error', message: 'Interupsi' },
  ]
  const bytes = new TextEncoder().encode(': heartbeat\r\n\r\n' + events.map(event => 'data: ' + JSON.stringify(event) + '\r\n\r\n').join(''))
  const stream = new ReadableStream({ start(controller) {
    for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
    controller.close()
  } })
  assert.deepEqual(await Array.fromAsync(readChatEvents(stream)), events)
  const interrupted = new ReadableStream({ start(controller) {
    controller.enqueue(bytes.slice(-5, -2))
    controller.close()
  } })
  await assert.rejects(Array.fromAsync(readChatEvents(interrupted)), /interrupted/)
})

test('recent turns survive long histories and verified cards use the committed ID and amount', () => {
  const rows = Array.from({ length: 110 }, (_, n) => [
    { role: 'user', content: 'turn ' + n + ' '.repeat(430) },
    { role: 'assistant', content: 'reply ' + n },
  ]).flat()
  const context = buildHistoryWindow(rows)
  assert.equal(context.at(-1).content, 'reply 109')
  assert(!context.some(message => message.content?.startsWith('turn 0 ')))
  const id = randomUUID()
  const card = receiptCard({ operation_id: randomUUID(), tool: 'add_transaction', action: 'created',
    row: { id, amount: 25000, note: String.fromCharCode(96).repeat(3) } })
  assert.equal(card.data.id, id)
  assert.equal(card.data.amount, 25000)
  assert.match(encodeCard(card), /\\u0060/)
  const reference = replaceCardsWithReferences(encodeCard(card))
  assert.match(reference, new RegExp(id))
  assert(!reference.includes('25000'))
})
